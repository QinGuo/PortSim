# Development guide

Start with README.md and GDD.md. Sections 03 and 09 cover regression scenarios and the first deliverable. Keep planned systems separate from current gameplay.

Use Node 24 and npm ci. Run npm test, npm run build, node smoke.mjs and node standard.mjs. The browser checks use Chrome. The offline preview is dist/index.html.

For visual changes, capture the initial build with tools/visual/sxs.sh baseline --preset full. After rebuilding run tools/visual/sxs.sh compare --preset full --skip-build and review .sxs/latest. Python 3 and Pillow are required for the comparison. Do not include local reports in releases.
