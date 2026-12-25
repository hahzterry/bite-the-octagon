-- Apply once in the SQL editor of your own Supabase project.
-- The application uses authenticated server endpoints, never browser service-role keys.
create table if not exists public.projects (
  id uuid primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  project jsonb not null,
  updated_at timestamptz not null default now()
);
create index if not exists projects_owner_idx on public.projects (owner_id, updated_at desc);
create table if not exists public.published_flyers (
  slug uuid primary key,
  project_id uuid not null unique references public.projects(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  project jsonb not null,
  views bigint not null default 0,
  clicks bigint not null default 0,
  updated_at timestamptz not null default now()
);
create table if not exists public.billing (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  stripe_customer text,
  stripe_subscription text unique,
  status text not null default 'inactive'
);
create table if not exists public.render_jobs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  snapshot jsonb not null,
  quality double precision not null default 1,
  status text not null default 'queued' check(status in ('queued','rendering','complete','failed')),
  progress int not null default 0 check(progress between 0 and 100),
  output_key text,
  error text,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz
);
create index if not exists render_queue_idx on public.render_jobs(status, created_at);
create index if not exists render_owner_idx on public.render_jobs(owner_id, created_at);
alter table public.projects enable row level security;
alter table public.published_flyers enable row level security;
alter table public.render_jobs enable row level security;
alter table public.billing enable row level security;
revoke all on public.projects,public.published_flyers,public.render_jobs,public.billing from anon, authenticated;
grant all on public.projects,public.published_flyers,public.render_jobs,public.billing to service_role;
-- All public access goes through api/index.js so private project rows never have a public policy.
create or replace function public.record_flyer_event(p_slug uuid,p_type text)
returns void language sql security invoker set search_path=public as $$
 update public.published_flyers set views=views+case when p_type='view' then 1 else 0 end,
 clicks=clicks+case when p_type='click' then 1 else 0 end where slug=p_slug and p_type in ('view','click');
$$;
create or replace function public.enqueue_render(p_owner uuid,p_project uuid,p_snapshot jsonb,p_quality double precision,p_paid_required boolean)
returns jsonb language plpgsql security invoker set search_path=public as $$
declare result uuid;
begin
 perform pg_advisory_xact_lock(hashtextextended(p_owner::text,0));
 if not exists(select 1 from projects where id=p_project and owner_id=p_owner) then return null; end if;
 if p_paid_required and not exists(select 1 from billing where owner_id=p_owner and status in ('active','trialing')) then return null; end if;
 if exists(select 1 from render_jobs where owner_id=p_owner and status in ('queued','rendering')) then return null; end if;
 if (select count(*) from render_jobs where owner_id=p_owner and created_at>=date_trunc('month',now())) >= 30 then return null; end if;
 insert into render_jobs(owner_id,project_id,snapshot,quality) values(p_owner,p_project,p_snapshot,p_quality) returning id into result;
 return jsonb_build_object('id',result);
end;
$$;
create or replace function public.claim_render_job()
returns setof public.render_jobs language plpgsql security invoker set search_path=public as $$
begin
 return query
 update render_jobs set status='rendering',started_at=now(),progress=1
 where id=(select id from render_jobs where status='queued' order by created_at for update skip locked limit 1)
 returning *;
end;
$$;
revoke all on function public.record_flyer_event(uuid,text) from public,anon,authenticated;
revoke all on function public.enqueue_render(uuid,uuid,jsonb,double precision,boolean) from public,anon,authenticated;
revoke all on function public.claim_render_job() from public,anon,authenticated;
grant execute on function public.record_flyer_event(uuid,text),public.enqueue_render(uuid,uuid,jsonb,double precision,boolean),public.claim_render_job() to service_role;
-- Cut Lumee v1.1.0. Apply before deploying the updated cloud API/worker.
-- This migration preserves existing users, projects, public links, jobs and billing.
begin;
alter table public.render_jobs add column if not exists claim_token uuid;
alter table public.render_jobs add column if not exists heartbeat_at timestamptz;
alter table public.render_jobs add column if not exists attempts integer not null default 0;
create index if not exists render_lease_idx on public.render_jobs(status,heartbeat_at);

-- Expired leases are claimable a second time; old workers cannot finish a new claim
-- because every progress/completion UPDATE includes its specific token.
create or replace function public.claim_render_job()
returns setof public.render_jobs language plpgsql security invoker set search_path=public as $$
begin
 update render_jobs set status='failed',error='Render worker lease expired twice. Please start a new render.',finished_at=now(),claim_token=null
 where status='rendering' and coalesce(heartbeat_at,started_at,created_at)<now()-interval '5 minutes' and attempts>=2;
 return query
 update render_jobs set status='rendering',started_at=now(),heartbeat_at=now(),claim_token=gen_random_uuid(),attempts=attempts+1,progress=1,error=null
 where id=(select id from render_jobs
  where status='queued' or (status='rendering' and attempts<2 and coalesce(heartbeat_at,started_at,created_at)<now()-interval '5 minutes')
  order by created_at for update skip locked limit 1)
 returning *;
end;
$$;
revoke all on function public.claim_render_job() from public,anon,authenticated;
grant execute on function public.claim_render_job() to service_role;

-- Durable fixed-window API budgets, shared across serverless instances.
-- No raw client IP or visitor fingerprint is stored. Public budgets apply per event.
create table if not exists public.api_budgets (
  budget_key text not null,
  bucket bigint not null,
  hits integer not null check(hits>0),
  expires_at timestamptz not null,
  primary key(budget_key,bucket)
);
create index if not exists api_budget_expiry_idx on public.api_budgets(expires_at);
alter table public.api_budgets enable row level security;
revoke all on public.api_budgets from public,anon,authenticated;
grant all on public.api_budgets to service_role;
create or replace function public.consume_api_budget(p_key text,p_limit integer,p_window_seconds integer)
returns boolean language plpgsql security invoker set search_path=public as $$
declare win bigint; accepted integer;
begin
 if p_key is null or length(p_key)>180 or p_limit<1 or p_limit>5000 or p_window_seconds<10 or p_window_seconds>86400 then return false; end if;
 win=floor(extract(epoch from clock_timestamp())/p_window_seconds)::bigint;
 insert into api_budgets(budget_key,bucket,hits,expires_at)
 values(p_key,win,1,to_timestamp((win+2)*p_window_seconds))
 on conflict(budget_key,bucket) do update set hits=api_budgets.hits+1 where api_budgets.hits<p_limit
 returning hits into accepted;
 if random()<0.015 then delete from api_budgets where expires_at<now(); end if;
 return accepted is not null;
end;
$$;
revoke all on function public.consume_api_budget(text,integer,integer) from public,anon,authenticated;
grant execute on function public.consume_api_budget(text,integer,integer) to service_role;
commit;
