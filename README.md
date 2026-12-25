# Cut Lumee v1.1.0 — Event Flyer Maker

The first workspace in Cut Lumee, a mobile-first event flyer and animated promotional-video studio for Lumee Booth, built as a **clean commercial edition** of the supplied Bite the Octagon project. The original PVE Canvas2D animation and drawing utilities are reused; the full original WebGL editor, copyrighted demo media and restricted Lyric-Sync models are intentionally not bundled.

## Start immediately (no API keys)

Requires Node.js 22.x and npm. No Bun, no nested workspaces, no GitHub package links.

```bash
npm ci
npm run dev
```

Open **http://localhost:4173** on your computer. For a phone on the same trusted Wi-Fi network, use your computer's LAN address and port 4173; HTTPS is required for some browser features (clipboard/PWA). Stop with Ctrl+C.

For a production build:

```bash
npm test
npm run build
npm start
```

## What's included

- 28 original event templates across nightlife, corporate, weddings, celebrations, music, sports, community and brand launches.
- Responsive desktop workspace and mobile bottom navigation; live drawing, 9:16, 1:1, 16:9, 4:5 formats.
- Editable event info, date/time and timezone, logo, photo, colors, opacity and zoom; touch drag/pinch positioning in Media tab.
- 15/30/45-second animation with a new three-scene campaign (hook, event details, call to action), timeline scrubbing, tempo or audio-energy-reactive visuals, user-supplied optional audio. No music is supplied.
- PNG export, four-format social pack ZIP, and local real-time video recording (MP4 if browser's MediaRecorder supports it, otherwise WebM). Keep the browser/tab visible during recording. Mobile device performance and codecs vary.
- IndexedDB local projects and media, layout JSON backup/import and full project backup/import with uploaded media (up to 64 MB of media), CSV batch creation of up to 100 event drafts using the current design, PWA offline app shell on HTTPS.
- QR codes for supplied ticket/RSVP URLs, portable share URLs (layout and text only), live flyer countdown and CTA.
- Optional Supabase accounts, cloud saves, private R2 assets, public event pages, view and ticket click counters, Stripe subscription checkout/portal/webhooks, AI copy endpoint and queued cloud MP4 renderer.
- The cloud render queue is PostgreSQL-backed (transactional job claiming), not Cloudflare Queues. It avoids an extra provider and suffices for initial scale.
- See [template preview](docs/template-preview.png), [campaign preview](docs/campaign-preview.png), and [15-second sample](docs/render-smoke.mp4) for actual rendered examples. The public SEO landing page is served at /flyer-maker; the editor stays at /. Existing local IndexedDB data uses the same storage name as v1.0. Existing layouts without a sequence retain the single-poster layout.

## Vercel: avoid the old Bun build problem

Upload this directory's **contents** to a new GitHub repo or clean branch. Do not copy old `bun.lock`, `bun.lockb`, `Lyric-Sync`, or the original demo projects into this deployment.

| Vercel setting | Value |
| --- | --- |
| Framework Preset | Other |
| Root Directory | Leave empty / repository root (where package.json and vercel.json are) |
| Install Command | npm ci |
| Build Command | npm run build |
| Output Directory | dist |
| Node.js | 22.x |

These commands are defined in vercel.json. Disable conflicting dashboard overrides or set them to the same values. The npm build simply copies the public app into dist. Vercel also includes the optional Node API at /api/index. Creating flyers and local downloads do not require a configured backend.

## Commercial cloud setup — order of operations

1. **Supabase:** create a new project at https://supabase.com/dashboard; run `supabase/schema.sql` once in the SQL Editor for a fresh database. **Existing v1.0 database:** stop the old rendering worker, run only `supabase/migrations/002-recovery-and-limits.sql`, then deploy the new app and worker. Do not re-run the full schema over an existing database. Preserve your prior environment values. Enable email/password authentication, set your production Site URL and allowed redirect URLs, and leave email confirmation enabled. Add `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` to Vercel server environment variables. The service-role key never belongs in frontend code.
2. **Cloudflare R2:** create a private bucket and scoped read/write API token at https://dash.cloudflare.com. Add the four R2 environment values. Configure the bucket's CORS to allow your exact app origin (including localhost if testing):
   ```json
   [{"AllowedOrigins":["https://your-app.example","http://localhost:4173"],"AllowedMethods":["GET","PUT","HEAD"],"AllowedHeaders":["Content-Type"],"ExposeHeaders":["ETag"],"MaxAgeSeconds":3600}]
   ```
   Uploads use expiring request signatures, owner-specific paths and server-side HEAD verification before project save. Keep the bucket private. Add provider quotas/rate limits before public self-service onboarding; an authorized direct upload may still exceed its declared size before the server rejects the project.
3. **Stripe:** create one recurring Price for Creator/Pro at https://dashboard.stripe.com, copy the actual `price_...` value into `STRIPE_PRICE_ID`, and set `STRIPE_SECRET_KEY`, `APP_URL`. Create a webhook to `https://your-app.example/api/index?action=webhook` with `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`; add its signing secret as `STRIPE_WEBHOOK_SECRET`. Enable Stripe Customer Portal. Test using Stripe test mode before taking live payments. The webhook verifies the raw signature and subscription price; no checkout redirect grants entitlement by itself.
4. **AI copy (optional):** set `AI_BASE_URL` to an OpenAI-compatible API base, `AI_API_KEY` and `AI_MODEL`. Only signed-in users can request suggestions. The local copy helper works without AI and identifies its behavior.
5. **Rendering worker:** deploy the repository using `worker/Dockerfile` (Docker context is the project root) to Railway or another long-running container host. Configure the Supabase service role and R2 values on the worker. One worker polls the durable queue, claims jobs atomically, renders PNG frames using Chromium and the same flyer renderer, encodes H.264 MP4 using FFmpeg, and uploads to R2. It can mix *only the customer's uploaded audio*, if present. Do not expose the worker's internal static service to the public. Set Vercel `ENABLE_CLOUD_RENDER=true` after the worker is running. The queue defaults to one active job/user and 30 jobs per calendar month, plus lease heartbeats and automatic stale-claim recovery up to two attempts, restricted to active Stripe subscribers. For an internal pilot only, set `REQUIRE_PAID_RENDER=false`. Local video export remains available independently.
6. Review database tables and R2 bucket, deploy again, then test signup, project save, uploading, publishing, analytics, unpublishing, Checkout, webhook verification, queue processing and MP4 download with a test account.

See `.env.example` for the complete environment variable list. Never commit actual secrets. Clone the file to .env.local for a private local development server, or enter values in your hosts' environment dashboards.

## Brand and SEO

Cut Lumee is the umbrella name. The shipped product is the event flyer maker, not a complete nonlinear video editor. Use /flyer-maker for searches such as event flyer maker, animated event flyer, nightclub flyer, and wedding invitation maker; future editing workspaces can have independent keyword-focused pages. The supplied landing page uses real local template renders and links directly to the editor.

## Commercial architecture

```
Mobile PWA / desktop studio (static ESM + Canvas2D)
  -> Vercel API (auth verification, server-side commands)
     -> Supabase Auth + PostgreSQL projects, publishing, counters, billing
     -> Private R2 via scoped expiring upload/download URLs
     -> Stripe Checkout + Customer Portal + verified webhooks
     -> Optional AI copy provider
     -> Postgres durable render_jobs -> dedicated Chromium/FFmpeg worker -> R2
```

The client uses dependency-free ESM/CSS and the portable PVE drawing/animation utilities rather than importing the complete WebGL editor. This is intentional: no external application dependency installation is required, and the clean build avoids the original missing-directory and Bun link failures. The scene design system is independent and can be extended via `public/src/templates.js` and `public/src/render.js`.

## Current limitations and next production gates

This is an operational **MVP**, not a certified production service. Cloud configurations require credentials and have not been tested against live accounts. System Chromium was unavailable in the development environment, so browser/mobile interactions, local MediaRecorder and the Docker worker have not received full browser E2E testing. The render code was verified on real native Canvas2D and by unit tests; browser behavior must be checked on real iPhone/Android/desktop devices.

- Local video is real-time, not frame-perfect on overloaded devices. Browser codec support determines MP4/WebM. Cloud output is deterministic frame-by-frame using Chromium (not yet exercised live). Local captured audio uses an energy envelope; cloud renderer uses configured BPM instead of audio-energy analysis.
- Mobile and desktop text fields/layers are template-based rather than a freeform multitrack editor. There is photo drag/zoom but no arbitrary scene-code editor, professional video clip timeline or licensed media marketplace.
- Portable links contain public event text/design in the URL and omit uploaded media. Cloud public flyers intentionally display only photo/logo, not audio. Coordinate consent and rights before publishing.
- Public analytics are raw view/click totals, not unique visitors or fraud-filtered attribution. No payment is necessary for local exports.
- Durable per-account API and per-public-event request budgets are included, plus render leases, heartbeats and stale-job recovery. Before open public onboarding: verify the migration against your live Supabase database; enforce R2 account/bucket quotas, implement retention/deletion for orphaned media, add edge abuse controls, global fleet concurrency limits and observability. Run Stripe webhook integration tests using the deployed runtime (raw body) and check pricing against actual rendering costs. Add account deletion, support and accessible/legal policies appropriate to your service.
- The original demo's copyrighted assets and noncommercial models are excluded; licenses of the reused utilities, fonts and QR code are included. Users must provide media they are authorized to use.

## Test and verification

`npm test` runs the dependency-free Node tests for templates, normalization, safe URLs, date/timezones, QR generation, R2 signing and local HTTP configuration/authorization. `npm run build` is the deployable static build. See docs/VERIFICATION.md for the tests run during packaging. See THIRD_PARTY_NOTICES.md for attribution and docs/UPGRADE-COMPARISON.md for the fork comparison.
