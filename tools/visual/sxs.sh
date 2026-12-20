#!/usr/bin/env bash
set -euo pipefail

# One-shot helper for PortSim SxS visual comparison.
# Usage:
#   tools/visual/sxs.sh baseline [--preset default|full] [--views ...] [--quality 均衡]
#   tools/visual/sxs.sh compare  [--preset default|full] [--views ...] [--quality 均衡] [--note "..."] [--skip-build] [--promote]

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"

CMD="${1:-compare}"
shift || true

PRESET="default"
VIEWS=""
QUALITY="均衡"
DPR="1"
NOTE=""
SKIP_BUILD=0
PROMOTE=0
DIST="dist/index.html"
BEFORE_DIR=".sxs/before"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --preset) PRESET="$2"; shift 2 ;;
    --views) VIEWS="$2"; shift 2 ;;
    --quality) QUALITY="$2"; shift 2 ;;
    --dpr) DPR="$2"; shift 2 ;;
    --note) NOTE="$2"; shift 2 ;;
    --dist) DIST="$2"; shift 2 ;;
    --before) BEFORE_DIR="$2"; shift 2 ;;
    --skip-build) SKIP_BUILD=1; shift ;;
    --promote) PROMOTE=1; shift ;;
    -h|--help)
      echo "Usage: sxs.sh [baseline|compare] [--preset default|full] [--views a,b] [--quality 节能|均衡|高画质] [--dpr 1] [--note text] [--dist path] [--before dir] [--skip-build] [--promote]"
      exit 0
      ;;
    *) echo "Unknown option: $1" >&2; exit 1 ;;
  esac
done

CAPTURE_ARGS=(--dist "$DIST" --preset "$PRESET" --quality "$QUALITY" --dpr "$DPR")
if [[ -n "$VIEWS" ]]; then
  CAPTURE_ARGS+=(--views "$VIEWS")
fi
if [[ -n "$NOTE" ]]; then
  CAPTURE_ARGS+=(--note "$NOTE")
fi

if [[ "$CMD" == "baseline" ]]; then
  if [[ "$SKIP_BUILD" -eq 0 && ! -f "$DIST" ]]; then
    npm run build
  fi
  rm -rf .sxs/before
  mkdir -p .sxs/before
  node tools/visual/capture.mjs --out .sxs/before "${CAPTURE_ARGS[@]}"
  echo "Baseline saved to $ROOT/.sxs/before"
  exit 0
fi

if [[ "$CMD" != "compare" ]]; then
  echo "Unknown command: $CMD (expected baseline or compare)" >&2
  exit 1
fi

if [[ "$SKIP_BUILD" -eq 0 ]]; then
  npm run build
fi

TS="$(date +%Y%m%d-%H%M%S)"
RUN_DIR=".sxs/runs/$TS"
AFTER_DIR="$RUN_DIR/after"
mkdir -p "$AFTER_DIR"

node tools/visual/capture.mjs --out "$AFTER_DIR" "${CAPTURE_ARGS[@]}"

COMP_ARGS=(--after "$AFTER_DIR" --out "$RUN_DIR")
if [[ -f "$BEFORE_DIR/manifest.json" ]]; then
  COMP_ARGS+=(--before "$BEFORE_DIR")
else
  echo "Warning: No baseline manifest at $BEFORE_DIR/manifest.json; creating baseline-only report." >&2
fi
if [[ -n "$NOTE" ]]; then
  COMP_ARGS+=(--note "$NOTE")
fi

python3 tools/visual/compare.py "${COMP_ARGS[@]}"

rm -rf .sxs/latest
mkdir -p .sxs/latest
cp -R "$RUN_DIR"/* .sxs/latest/

if [[ "$PROMOTE" -eq 1 ]]; then
  rm -rf .sxs/before
  cp -R "$AFTER_DIR" .sxs/before
  echo "Promoted $AFTER_DIR to .sxs/before for next turn."
fi

echo "SxS overview: $ROOT/.sxs/latest/sxs-overview.png"
echo "SxS report:   $ROOT/.sxs/latest/sxs-report.html"
