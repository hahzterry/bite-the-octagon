# Upgrade comparison
The supplied Bite the Octagon updated fork was inspected against the prior fork and Lumee Motion Flyers 1.0. The updated original fork adds a repeat-pass WebGL cache, GPU figure compositing and footage/frame-resolution improvements. Its portable Canvas2D drawing, skew and utility files reused by Lumee are unchanged. The original project was not executed.

| Area | Updated original fork | Lumee 1.0 | Cut Lumee 1.1 |
|---|---|---|---|
| Workflow | General scene/figure production and export | Template-based event flyers | 28 templates, still and three-stage animated campaigns |
| Rendering | WebGL reuse, figure integration, resolution improvements | Canvas2D | Cache stable backgrounds, adapt preview resolution and cap preview work |
| Distribution | Bun workspaces and local package links | Standalone npm static build | Same standalone build, SEO landing page |
| Social media | General video pipeline | One export at a time | Four-format PNG ZIP; 15/30/45-second video |
| Backups | Original source/project workflow | Layout only | Complete project including uploaded media |
| Cloud | Not adopted | Postgres render queue | Lease heartbeat/recovery, durable request limits and signed render history |

The original WebGL features were not transplanted wholesale: they require the larger scene engine and its dependencies, while the commercial app uses a portable Canvas2D renderer. The caching and preview-resolution approach is adapted to this architecture. Original demo videos, music and restricted models are not bundled. No unrelated third-party application or media is needed for the editor.

Cut Lumee is an umbrella brand; the current workspace is specifically a flyer and promotional-video maker. Future clip editing, captions, multitrack audio/video and more general timeline tools are not included in this release.
