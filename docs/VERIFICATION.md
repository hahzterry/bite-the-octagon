# Packaging verification — Cut Lumee 1.1.0

- Node 24.24.0 verification environment; deployment target remains Node 22.x.
- 18 automated tests passed, covering rendering helpers, template/safe input, QR, media backup, CRC32 ZIP, local server, static editor IDs and migration structure.
- 336 actual Canvas2D scene renders: all 28 templates × four aspect ratios × three campaign stages, with distinct scene hashes and repeat-frame determinism checks using @napi-rs/canvas in the verification environment (not a runtime dependency).
- Actual render review sheets: template-preview.png and campaign-preview.png.
- Four-format social pack ZIP opened and all four PNGs verified.
- Native Canvas2D + FFmpeg produced a 15-second silent H.264 video at 360×640 and 30 fps, confirmed by ffprobe (render-smoke.mp4).
- Standalone npm build and JavaScript syntax checks.
- Chromium executable was unavailable. Browser interactions, MediaRecorder, phone performance and the Docker worker still require real-device/end-to-end testing. Native renders and encoding do not establish browser or worker compatibility.
- No live Supabase, R2, Stripe, AI, payment or Vercel account was exercised. The additive SQL migration has structural tests only; it must be tested with a disposable database before production. The original updated fork was inspected, not built or executed.
