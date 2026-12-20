# Development guide

Start with README.md and GDD.md. Sections 03 and 09 cover regression scenarios and the first deliverable. Keep planned systems separate from current gameplay.

Use Node 24 and npm ci. Run npm test, npm run build, node smoke.mjs and node standard.mjs. The browser checks use Chrome. The offline preview is dist/index.html.

For visual changes, capture the initial build with tools/visual/sxs.sh baseline --preset full. After rebuilding run tools/visual/sxs.sh compare --preset full --skip-build and review .sxs/latest. Python 3 and Pillow are required for the comparison. Do not include local reports in releases.

## X1 Lite Workspace Rules

- Before each round of development, read `PROGRESS.md`, `ROADMAP.md`, `ARCHITECTURE.md`, and `ART_DIRECTION.md` alongside `README.md` and `GDD.md`. After each round, update `PROGRESS.md` and `CHANGELOG.md` and commit locally.
- Keep Git identity local to this repo (`PortSim Studio (X1 Lite) <portsim-dev@x1-lite.local>`). Never modify global Git config, add remotes, push, or publish without explicit user authorization.
- Keep `.backups/`, `.sxs/`, `node_modules/`, and generated `PortSim-*.zip` untracked.
- On Linux/X1 Lite, default Playwright headless Chrome falls back to CPU SwiftShader (~1.5–2.6 FPS). Use `DISPLAY=:0` with hardware ANGLE OpenGL flags (`tools/visual/bench.mjs --mode gpu` or an equivalent non-invasive launcher) for real **AMD Radeon 780M** FPS/VRAM profiling and fast E2E runs (`smoke.mjs`, `lighting.mjs`, `views.mjs`, `stills.mjs`, `districts.mjs`, `standard.mjs`). Note that `views.mjs` writes 6 temporary PNGs to the repo root—remove them after running.
- For Mac mini playtest previews, serve `dist/` bound to `0.0.0.0` (default preview port `18826` when `18825` is occupied by another project), verify `HTTP 200`, and report both LAN and Tailscale URLs.
