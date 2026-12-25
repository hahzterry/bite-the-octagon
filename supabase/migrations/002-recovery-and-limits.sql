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
