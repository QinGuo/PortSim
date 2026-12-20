#!/usr/bin/env python3
"""
Build visual Side-by-Side (SxS) comparison assets for PortSim:
  - sxs-overview.png : stacked Before | After | Diff contact sheet
  - sxs-<view>.png   : per-view Before | After | Diff strip
  - sxs-report.html  : self-contained interactive curtain-split / SxS / diff viewer
"""
from __future__ import annotations

import argparse
import base64
import datetime as dt
import html
import io
import json
import os
from pathlib import Path
from typing import Dict, List, Optional, Tuple

from PIL import Image, ImageChops, ImageDraw, ImageFont, ImageStat

FONT_CANDIDATES = [
    "/System/Library/Fonts/STHeiti Medium.ttc",
    "/System/Library/Fonts/STHeiti Light.ttc",
    "/System/Library/Fonts/PingFang.ttc",
    "/System/Library/Fonts/Supplemental/Arial Unicode.ttf",
    "/System/Library/Fonts/Supplemental/Arial.ttf",
]


def load_font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    for p in FONT_CANDIDATES:
        if os.path.exists(p):
            try:
                return ImageFont.truetype(p, size=size)
            except OSError:
                continue
    return ImageFont.load_default()


def heat_color(mag: float) -> Tuple[int, int, int]:
    """Map normalized diff magnitude [0, 1] to a legible dark-to-bright heatmap."""
    t = max(0.0, min(1.0, mag))
    if t < 0.03:
        return (16, 20, 28)
    if t < 0.35:
        u = (t - 0.03) / 0.32
        return (int(20 + 50 * u), int(55 + 155 * u), int(110 + 135 * u))
    if t < 0.7:
        u = (t - 0.35) / 0.35
        return (int(70 + 185 * u), int(210 + 25 * u), int(245 - 190 * u))
    u = (t - 0.7) / 0.3
    return (255, int(235 - 165 * u), int(55 - 25 * u))


# Precompute 256-entry RGB lookup tables for fast vectorized LUT coloring via point().
_LUT_R, _LUT_G, _LUT_B = [], [], []
for _i in range(256):
    _r, _g, _b = heat_color(_i / 255.0)
    _LUT_R.append(_r)
    _LUT_G.append(_g)
    _LUT_B.append(_b)


def compute_diff(before: Image.Image, after: Image.Image, gain: float = 4.0) -> Tuple[Image.Image, Image.Image, Dict[str, float]]:
    b_rgb = before.convert("RGB")
    a_rgb = after.convert("RGB")
    if b_rgb.size != a_rgb.size:
        b_rgb = b_rgb.resize(a_rgb.size, Image.Resampling.LANCZOS)

    diff = ImageChops.difference(b_rgb, a_rgb)
    # Grayscale max-like intensity using perceived luminance of delta.
    gray = diff.convert("L")
    hist = gray.histogram()
    total_px = sum(hist) or 1
    # Pixels whose delta luminance > 3/255 (~1.2%) count as visibly changed.
    changed_px = sum(hist[4:])
    changed_pct = (changed_px / total_px) * 100.0
    mean_delta = ImageStat.Stat(gray).mean[0]
    b_luma = ImageStat.Stat(b_rgb.convert("L")).mean[0]
    a_luma = ImageStat.Stat(a_rgb.convert("L")).mean[0]

    # Amplified grayscale -> LUT heatmap
    amp = gray.point(lambda v: min(255, int(v * gain)))
    heatmap = Image.merge("RGB", (amp.point(_LUT_R), amp.point(_LUT_G), amp.point(_LUT_B)))

    # Red overlay on top of "after" image for subtle spatial localization
    mask = gray.point(lambda v: 0 if v <= 3 else min(220, int(v * gain * 0.9)))
    red_layer = Image.new("RGB", a_rgb.size, (255, 70, 85))
    overlay = Image.composite(red_layer, a_rgb, mask)

    stats = {
        "changed_pct": round(changed_pct, 2),
        "mean_delta": round(mean_delta, 2),
        "luma_before": round(b_luma, 1),
        "luma_after": round(a_luma, 1),
        "luma_diff": round(a_luma - b_luma, 1),
        "size_mismatch": 0.0 if before.size == after.size else 1.0,
    }
    return heatmap, overlay, stats


def fit_box(img: Image.Image, max_w: int, max_h: int) -> Image.Image:
    w, h = img.size
    scale = min(max_w / w, max_h / h)
    nw = max(1, int(round(w * scale)))
    nh = max(1, int(round(h * scale)))
    if (nw, nh) == (w, h):
        return img.copy()
    return img.resize((nw, nh), Image.Resampling.LANCZOS)


def img_to_data_url(img: Image.Image, fmt: str = "JPEG", quality: int = 86) -> str:
    buf = io.BytesIO()
    if fmt.upper() == "PNG":
        img.save(buf, format="PNG", optimize=True)
        mime = "image/png"
    else:
        img.convert("RGB").save(buf, format="JPEG", quality=quality, optimize=True)
        mime = "image/jpeg"
    b64 = base64.b64encode(buf.getvalue()).decode("ascii")
    return f"data:{mime};base64,{b64}"


def draw_panel_strip(
    label: str,
    before: Optional[Image.Image],
    after: Image.Image,
    heatmap: Optional[Image.Image],
    stats: Optional[Dict[str, float]],
    panel_max_w: int = 640,
    panel_max_h: int = 430,
) -> Image.Image:
    pad = 16
    gap = 12
    header_h = 46
    sublabel_h = 26

    panels: List[Tuple[str, Image.Image, Tuple[int, int, int]]] = []
    if before is not None and heatmap is not None:
        panels.append(("修改前 Before", fit_box(before.convert("RGB"), panel_max_w, panel_max_h), (148, 163, 184)))
        panels.append(("修改后 After", fit_box(after.convert("RGB"), panel_max_w, panel_max_h), (96, 165, 250)))
        panels.append(("差异热力 Diff ×4", fit_box(heatmap.convert("RGB"), panel_max_w, panel_max_h), (251, 191, 36)))
    else:
        panels.append(("基线快照 Baseline (暂无修改前)", fit_box(after.convert("RGB"), panel_max_w, panel_max_h), (96, 165, 250)))

    slot_w = panel_max_w
    slot_h = panel_max_h
    total_w = pad * 2 + slot_w * len(panels) + gap * (len(panels) - 1)
    total_h = header_h + sublabel_h + slot_h + pad

    canvas = Image.new("RGB", (total_w, total_h), (15, 20, 29))
    draw = ImageDraw.Draw(canvas)
    f_title = load_font(20)
    f_meta = load_font(15)
    f_sub = load_font(14)

    draw.text((pad, 13), label, font=f_title, fill=(241, 245, 249))
    if stats is not None:
        sign = "+" if stats["luma_diff"] >= 0 else ""
        badge = f"变化像素 {stats['changed_pct']:.1f}%  ·  平均Δ {stats['mean_delta']:.1f}  ·  亮度 {sign}{stats['luma_diff']:.1f}"
        bbox = draw.textbbox((0, 0), badge, font=f_meta)
        bw = bbox[2] - bbox[0]
        color = (251, 191, 36) if stats["changed_pct"] >= 1.0 else (148, 163, 184)
        draw.text((total_w - pad - bw, 16), badge, font=f_meta, fill=color)

    for idx, (caption, im, accent) in enumerate(panels):
        x0 = pad + idx * (slot_w + gap)
        y_cap = header_h
        draw.text((x0 + 4, y_cap + 3), caption, font=f_sub, fill=accent)
        box_y = header_h + sublabel_h
        draw.rectangle([x0, box_y, x0 + slot_w, box_y + slot_h], fill=(9, 12, 18), outline=(42, 52, 68), width=1)
        px = x0 + (slot_w - im.width) // 2
        py = box_y + (slot_h - im.height) // 2
        canvas.paste(im, (px, py))

    return canvas


def build_overview_sheet(strips: List[Image.Image], title: str, subtitle: str) -> Image.Image:
    if not strips:
        raise ValueError("No strips to compose")
    w = max(s.width for s in strips)
    banner_h = 74
    gap = 8
    total_h = banner_h + sum(s.height for s in strips) + gap * (len(strips) - 1) + 16
    sheet = Image.new("RGB", (w, total_h), (11, 15, 22))
    draw = ImageDraw.Draw(sheet)
    f_h1 = load_font(24)
    f_sub = load_font(15)
    draw.text((18, 14), title, font=f_h1, fill=(248, 250, 252))
    draw.text((18, 46), subtitle, font=f_sub, fill=(148, 163, 184))
    y = banner_h
    for s in strips:
        sheet.paste(s, ((w - s.width) // 2, y))
        y += s.height + gap
    return sheet


def build_html_report(
    items: List[Dict],
    title: str,
    note: str,
    before_meta: Optional[Dict],
    after_meta: Dict,
    out_path: Path,
) -> None:
    has_before = any(item["before_url"] is not None for item in items)
    data_json = json.dumps(items, ensure_ascii=False)
    created = dt.datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    before_time = (before_meta or {}).get("createdAt", "无基线")
    after_time = after_meta.get("createdAt", "")
    summary_badge = (
        f"对比视图 {len(items)} 张 · 平均变化 {sum(i['stats']['changed_pct'] for i in items if i['stats']) / max(1, sum(1 for i in items if i['stats'])):.1f}%"
        if has_before
        else f"首次基线快照 · {len(items)} 张"
    )
    note_html = f'<p class="note">{html.escape(note)}</p>' if note else ""

    page = f"""<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>{html.escape(title)}</title>
<style>
  :root {{
    --bg: #0b0f17;
    --panel: #131a26;
    --border: #263144;
    --text: #eef2f7;
    --muted: #94a3b8;
    --accent: #60a5fa;
    --warn: #fbbf24;
  }}
  * {{ box-sizing: border-box; }}
  body {{
    margin: 0;
    font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "STHeiti", "Segoe UI", sans-serif;
    background: var(--bg);
    color: var(--text);
    line-height: 1.45;
  }}
  header {{
    padding: 16px 22px 12px;
    border-bottom: 1px solid var(--border);
    background: #0e1420;
  }}
  .top {{
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 10px;
  }}
  h1 {{ margin: 0; font-size: 18px; font-weight: 600; }}
  .meta {{ font-size: 12px; color: var(--muted); }}
  .note {{
    margin: 8px 0 0;
    padding: 7px 10px;
    background: rgba(96, 165, 250, 0.1);
    border-left: 3px solid var(--accent);
    border-radius: 4px;
    font-size: 13px;
    color: #dbeafe;
  }}
  .bar {{
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 10px 22px;
    border-bottom: 1px solid var(--border);
    background: #101622;
  }}
  .tabs, .modes, .zoombar {{ display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }}
  .controls-right {{ display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }}
  .zoombar {{
    padding-left: 10px;
    border-left: 1px solid var(--border);
  }}
  .zoombar button {{
    padding: 5px 9px;
    font-size: 12px;
  }}
  .zoom-readout {{
    min-width: 52px;
    text-align: center;
    font-variant-numeric: tabular-nums;
  }}
  button {{
    border: 1px solid var(--border);
    background: var(--panel);
    color: var(--text);
    padding: 6px 11px;
    border-radius: 7px;
    font-size: 13px;
    cursor: pointer;
    transition: border-color .15s, background .15s;
  }}
  button:hover {{ border-color: #475569; }}
  button.active {{
    background: #1e3a5f;
    border-color: var(--accent);
    color: #fff;
  }}
  button:disabled {{ opacity: 0.45; cursor: not-allowed; }}
  .pct {{
    font-size: 11px;
    margin-left: 5px;
    color: var(--muted);
  }}
  .pct.hot {{ color: var(--warn); }}
  main {{
    padding: 16px 22px 30px;
    max-width: 1520px;
    margin: 0 auto;
  }}
  .stats {{
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 14px;
    margin-bottom: 12px;
    font-size: 13px;
    color: var(--muted);
  }}
  .stats strong {{ color: var(--text); font-weight: 600; }}
  .coord-pill {{
    margin-left: auto;
    font-size: 12px;
    font-variant-numeric: tabular-nums;
    color: #cbd5e1;
  }}
  /* Shared zoom viewport */
  .zoom-viewport {{
    position: relative;
    overflow: hidden;
    background: #070a10;
    user-select: none;
    touch-action: none;
  }}
  .zoom-viewport.panning {{ cursor: grabbing !important; }}
  .zoom-viewport.can-pan {{ cursor: grab; }}
  .zoom-viewport.loupe-on {{ cursor: crosshair; }}
  .zoom-content {{
    position: absolute;
    inset: 0;
    transform-origin: 0 0;
    will-change: transform;
  }}
  .zoom-content img {{
    display: block;
    width: 100%;
    height: 100%;
    object-fit: fill;
    pointer-events: none;
    -webkit-user-drag: none;
  }}
  body.crisp .zoom-content img,
  body.crisp .loupe-lens {{
    image-rendering: pixelated;
  }}
  /* Curtain Split */
  .split-frame {{
    position: relative;
    margin: 0 auto;
    max-width: 100%;
    border: 1px solid var(--border);
    border-radius: 10px;
    overflow: hidden;
    background: #070a10;
  }}
  .split-after {{
    position: absolute;
    inset: 0;
    overflow: hidden;
  }}
  .handle {{
    position: absolute;
    top: 0;
    bottom: 0;
    width: 2px;
    background: #fff;
    box-shadow: 0 0 12px rgba(0,0,0,0.85);
    pointer-events: none;
    z-index: 6;
  }}
  .handle-grab {{
    position: absolute;
    top: 0;
    bottom: 0;
    width: 26px;
    transform: translateX(-50%);
    cursor: ew-resize;
    z-index: 7;
    pointer-events: auto;
  }}
  .handle-knob {{
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    width: 34px;
    height: 34px;
    border-radius: 999px;
    background: rgba(15, 23, 42, 0.92);
    border: 1.5px solid #fff;
    display: grid;
    place-items: center;
    font-size: 14px;
    color: #fff;
    box-shadow: 0 2px 10px rgba(0,0,0,0.55);
  }}
  .tag {{
    position: absolute;
    top: 10px;
    padding: 3px 9px;
    border-radius: 999px;
    font-size: 12px;
    font-weight: 600;
    background: rgba(10, 14, 22, 0.78);
    border: 1px solid rgba(255,255,255,0.2);
    pointer-events: none;
    z-index: 5;
  }}
  .tag.left {{ left: 10px; }}
  .tag.right {{ right: 10px; color: #93c5fd; }}
  /* Side-by-side */
  .sbs-grid {{
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }}
  .sbs-grid.three {{
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }}
  .card {{
    border: 1px solid var(--border);
    border-radius: 10px;
    overflow: hidden;
    background: #0d121b;
  }}
  .card-h {{
    padding: 6px 10px;
    font-size: 12px;
    color: var(--muted);
    border-bottom: 1px solid var(--border);
    display: flex;
    justify-content: space-between;
  }}
  /* Synchronized Magnifier Loupe */
  .loupe-lens {{
    position: absolute;
    width: 176px;
    height: 176px;
    border-radius: 999px;
    border: 2px solid rgba(255,255,255,0.92);
    box-shadow: 0 10px 28px rgba(0,0,0,0.68), inset 0 0 0 1px rgba(0,0,0,0.5);
    pointer-events: none;
    z-index: 10;
    display: none;
    overflow: hidden;
    transform: translate(-50%, -50%);
    background-repeat: no-repeat;
    background-color: #070a10;
  }}
  .loupe-lens.visible {{ display: block; }}
  .loupe-half {{
    position: absolute;
    inset: 0;
    background-repeat: no-repeat;
    pointer-events: none;
  }}
  .loupe-divider {{
    position: absolute;
    top: 0;
    bottom: 0;
    left: 50%;
    width: 1px;
    background: rgba(255,255,255,0.9);
    box-shadow: 0 0 4px rgba(0,0,0,0.8);
    pointer-events: none;
  }}
  .loupe-cross {{
    position: absolute;
    inset: 0;
    pointer-events: none;
  }}
  .loupe-cross::before,
  .loupe-cross::after {{
    content: "";
    position: absolute;
    background: rgba(96, 165, 250, 0.72);
  }}
  .loupe-cross::before {{ left: 50%; top: 50%; width: 10px; height: 1px; transform: translate(-50%, -50%); }}
  .loupe-cross::after {{ left: 50%; top: 50%; width: 1px; height: 10px; transform: translate(-50%, -50%); }}
  .loupe-badge {{
    position: absolute;
    bottom: 6px;
    left: 50%;
    transform: translateX(-50%);
    padding: 1px 6px;
    border-radius: 999px;
    font-size: 10px;
    font-weight: 600;
    background: rgba(10,14,22,0.82);
    color: #dbeafe;
    border: 1px solid rgba(255,255,255,0.18);
    white-space: nowrap;
  }}
  .hint {{
    margin-top: 10px;
    text-align: center;
    font-size: 12px;
    color: var(--muted);
  }}
  @media (max-width: 900px) {{
    .sbs-grid, .sbs-grid.three {{ grid-template-columns: 1fr; }}
    .zoombar {{ padding-left: 0; border-left: none; }}
  }}
</style>
</head>
<body>
<header>
  <div class="top">
    <h1>{html.escape(title)}</h1>
    <div class="meta">{html.escape(summary_badge)} · 生成于 {html.escape(created)}</div>
  </div>
  <div class="meta" style="margin-top:4px;">修改前: {html.escape(before_time)}　｜　修改后: {html.escape(after_time)}</div>
  {note_html}
</header>
<div class="bar">
  <div class="tabs" id="tabs"></div>
  <div class="controls-right">
    <div class="modes" id="modes">
      <button data-mode="split">拉帘对比 (1)</button>
      <button data-mode="sbs">并排对比 (2)</button>
      <button data-mode="diff">差异高亮 (3)</button>
      <button data-mode="overlay">叠加红框 (4)</button>
    </div>
    <div class="zoombar">
      <button id="zOut" title="缩小 (-)">−</button>
      <button id="zReset" class="zoom-readout" title="重置适应窗口 (0)">100%</button>
      <button id="zIn" title="放大 (+)">+</button>
      <button id="zOne" title="按原始像素 1:1 显示">1:1</button>
      <button id="zCrisp" title="像素锐化显示（查看边缘/锯齿）">像素</button>
      <button id="zLoupe" title="同步放大镜 (Z)">放大镜 (Z)</button>
      <button id="zLoupeMag" title="切换放大镜倍率" style="display:none;">3×</button>
    </div>
  </div>
</div>
<main>
  <div class="stats" id="stats"></div>
  <div id="stage"></div>
  <div class="hint">滚轮缩放（以指针为中心）· 双击放大/还原 · 放大后拖动同步平移（拉帘模式拖中间手柄或按住 Shift 拖拉帘）· 按 Z 开启同步放大镜 · 快捷键: 1-4 模式，←/→ 视图，+/−/0 缩放</div>
</main>
<script>
const ITEMS = {data_json};
const HAS_BEFORE = {str(has_before).lower()};
const LOUPE_MAGS = [2, 3, 5, 8];
let idx = 0;
let mode = HAS_BEFORE ? "split" : "sbs";
let pos = 0.5;
let scale = 1;
let txNorm = 0; // normalized by viewport width, range [1 - scale, 0]
let tyNorm = 0; // normalized by viewport height, range [1 - scale, 0]
let crisp = false;
let loupeOn = false;
let loupeMagIdx = 1; // default 3x
let hoverCoord = null; // normalized {{ ix, iy }} inside image

const tabsEl = document.getElementById("tabs");
const modesEl = document.getElementById("modes");
const statsEl = document.getElementById("stats");
const stageEl = document.getElementById("stage");
const zOutBtn = document.getElementById("zOut");
const zResetBtn = document.getElementById("zReset");
const zInBtn = document.getElementById("zIn");
const zOneBtn = document.getElementById("zOne");
const zCrispBtn = document.getElementById("zCrisp");
const zLoupeBtn = document.getElementById("zLoupe");
const zLoupeMagBtn = document.getElementById("zLoupeMag");

function clamp(v, lo, hi) {{ return Math.max(lo, Math.min(hi, v)); }}

function resetZoom() {{
  scale = 1;
  txNorm = 0;
  tyNorm = 0;
  hoverCoord = null;
  applyTransform();
}}

function setZoom(newScale, pivotPx = 0.5, pivotPy = 0.5) {{
  const s = clamp(newScale, 1, 8);
  const ix = clamp((pivotPx - txNorm) / scale, 0, 1);
  const iy = clamp((pivotPy - tyNorm) / scale, 0, 1);
  scale = s;
  txNorm = clamp(pivotPx - ix * scale, 1 - scale, 0);
  tyNorm = clamp(pivotPy - iy * scale, 1 - scale, 0);
  applyTransform();
}}

function updateZoomToolbar() {{
  zResetBtn.textContent = `${{Math.round(scale * 100)}}%`;
  zResetBtn.classList.toggle("active", scale > 1.01);
  zCrispBtn.classList.toggle("active", crisp);
  zLoupeBtn.classList.toggle("active", loupeOn);
  zLoupeMagBtn.style.display = loupeOn ? "inline-block" : "none";
  zLoupeMagBtn.textContent = `${{LOUPE_MAGS[loupeMagIdx]}}×`;
  document.body.classList.toggle("crisp", crisp);
}}

function applyTransform() {{
  updateZoomToolbar();
  const viewports = stageEl.querySelectorAll(".zoom-viewport");
  viewports.forEach((vp) => {{
    vp.classList.toggle("can-pan", scale > 1.01 && !loupeOn);
    vp.classList.toggle("loupe-on", loupeOn);
    const content = vp.querySelector(".zoom-content");
    if (content) {{
      content.style.transform = `translate(${{txNorm * 100}}%, ${{tyNorm * 100}}%) scale(${{scale}})`;
    }}
  }});
  const afterLayer = document.getElementById("splitAfter");
  const handle = document.getElementById("handle");
  const grab = document.getElementById("handleGrab");
  if (afterLayer && handle && grab) {{
    afterLayer.style.clipPath = `inset(0 0 0 ${{(pos * 100).toFixed(3)}}%)`;
    const screenPct = clamp((txNorm + pos * scale) * 100, -2, 102);
    handle.style.left = `${{screenPct.toFixed(3)}}%`;
    grab.style.left = `${{screenPct.toFixed(3)}}%`;
    const offScreen = screenPct < 0 || screenPct > 100;
    handle.style.opacity = offScreen ? "0" : "1";
    grab.style.pointerEvents = offScreen ? "none" : "auto";
  }}
  updateLoupe();
}}

function updateLoupe() {{
  const coordEl = document.getElementById("coordPill");
  const it = ITEMS[idx];
  const mag = LOUPE_MAGS[loupeMagIdx];
  const viewports = stageEl.querySelectorAll(".zoom-viewport");
  if (!loupeOn || !hoverCoord) {{
    viewports.forEach((vp) => {{
      const lens = vp.querySelector(".loupe-lens");
      if (lens) lens.classList.remove("visible");
    }});
    if (coordEl) coordEl.textContent = "";
    return;
  }}
  const {{ ix, iy }} = hoverCoord;
  if (coordEl && it.width && it.height) {{
    coordEl.textContent = `坐标 (${{Math.round(ix * it.width)}}, ${{Math.round(iy * it.height)}})`;
  }}
  const lensSize = 176;
  viewports.forEach((vp) => {{
    const lens = vp.querySelector(".loupe-lens");
    if (!lens) return;
    const rect = vp.getBoundingClientRect();
    const sx = (txNorm + ix * scale) * rect.width;
    const sy = (tyNorm + iy * scale) * rect.height;
    if (sx < 0 || sx > rect.width || sy < 0 || sy > rect.height) {{
      lens.classList.remove("visible");
      return;
    }}
    const bgW = rect.width * scale * mag;
    const bgH = rect.height * scale * mag;
    const bx = lensSize / 2 - ix * bgW;
    const by = lensSize / 2 - iy * bgH;
    lens.style.left = `${{sx}}px`;
    lens.style.top = `${{sy}}px`;
    lens.classList.add("visible");
    if (lens.dataset.split === "1") {{
      const leftHalf = lens.querySelector(".loupe-half.before");
      const rightHalf = lens.querySelector(".loupe-half.after");
      [leftHalf, rightHalf].forEach((h) => {{
        h.style.backgroundSize = `${{bgW}}px ${{bgH}}px`;
        h.style.backgroundPosition = `${{bx}}px ${{by}}px`;
      }});
      rightHalf.style.clipPath = "inset(0 0 0 50%)";
      const badge = lens.querySelector(".loupe-badge");
      if (badge) badge.textContent = `前｜后 ${{Math.round(scale * mag * 10) / 10}}×`;
    }} else {{
      lens.style.backgroundSize = `${{bgW}}px ${{bgH}}px`;
      lens.style.backgroundPosition = `${{bx}}px ${{by}}px`;
      const badge = lens.querySelector(".loupe-badge");
      if (badge) badge.textContent = `${{Math.round(scale * mag * 10) / 10}}×`;
    }}
  }});
}}

function renderTabs() {{
  tabsEl.innerHTML = "";
  ITEMS.forEach((it, i) => {{
    const b = document.createElement("button");
    b.className = i === idx ? "active" : "";
    let badge = "";
    if (it.stats) {{
      const cls = it.stats.changed_pct >= 1.0 ? "pct hot" : "pct";
      badge = `<span class="${{cls}}">${{it.stats.changed_pct.toFixed(1)}}%</span>`;
    }}
    b.innerHTML = `${{it.label}}${{badge}}`;
    b.onclick = () => {{ idx = i; resetZoom(); render(); }};
    tabsEl.append(b);
  }});
}}

function renderModes() {{
  modesEl.querySelectorAll("button").forEach((b) => {{
    const m = b.dataset.mode;
    b.disabled = !HAS_BEFORE && m !== "sbs";
    b.className = m === mode ? "active" : "";
    b.onclick = () => {{ mode = m; hoverCoord = null; render(); }};
  }});
}}

function renderStats(it) {{
  if (!it.stats) {{
    statsEl.innerHTML = `<span>视图: <strong>${{it.label}}</strong></span><span>暂无修改前基线截图（本轮结果已保存，下次修改即可对比）。</span><span class="coord-pill" id="coordPill"></span>`;
    return;
  }}
  const s = it.stats;
  const sign = s.luma_diff >= 0 ? "+" : "";
  statsEl.innerHTML = `
    <span>视图: <strong>${{it.label}}</strong></span>
    <span>尺寸: <strong>${{it.size}}</strong></span>
    <span>变化像素: <strong>${{s.changed_pct.toFixed(2)}}%</strong></span>
    <span>平均差异 Δ: <strong>${{s.mean_delta.toFixed(2)}}</strong></span>
    <span>亮度变化: <strong>${{s.luma_before}} → ${{s.luma_after}} (${{sign}}${{s.luma_diff}})</strong></span>
    <span class="coord-pill" id="coordPill"></span>
  `;
}}

function bindViewportEvents(vp, isSplit) {{
  const getNorm = (e) => {{
    const r = vp.getBoundingClientRect();
    return {{
      px: (e.clientX - r.left) / Math.max(1, r.width),
      py: (e.clientY - r.top) / Math.max(1, r.height),
      w: Math.max(1, r.width),
      h: Math.max(1, r.height),
    }};
  }};

  vp.addEventListener("wheel", (e) => {{
    e.preventDefault();
    const {{ px, py }} = getNorm(e);
    const factor = Math.exp(-e.deltaY * 0.0022);
    setZoom(scale * factor, px, py);
    if (loupeOn) {{
      hoverCoord = {{
        ix: clamp((px - txNorm) / scale, 0, 1),
        iy: clamp((py - tyNorm) / scale, 0, 1),
      }};
      updateLoupe();
    }}
  }}, {{ passive: false }});

  vp.addEventListener("dblclick", (e) => {{
    const {{ px, py }} = getNorm(e);
    if (scale < 2.2) setZoom(2.5, px, py);
    else resetZoom();
  }});

  let dragMode = null; // "pan" | "split"
  let startX = 0, startY = 0, startTx = 0, startTy = 0;

  vp.addEventListener("pointerdown", (e) => {{
    if (e.button !== 0) return;
    const hitHandle = isSplit && (e.target.closest("#handleGrab") || e.shiftKey);
    if (hitHandle) dragMode = "split";
    else if (scale > 1.01) dragMode = "pan";
    else if (isSplit) dragMode = "split";
    else return;
    vp.setPointerCapture(e.pointerId);
    startX = e.clientX;
    startY = e.clientY;
    startTx = txNorm;
    startTy = tyNorm;
    if (dragMode === "pan") vp.classList.add("panning");
    if (dragMode === "split") {{
      const {{ px }} = getNorm(e);
      pos = clamp((px - txNorm) / scale, 0, 1);
      applyTransform();
    }}
  }});

  vp.addEventListener("pointermove", (e) => {{
    const {{ px, py, w, h }} = getNorm(e);
    if (loupeOn) {{
      hoverCoord = {{
        ix: clamp((px - txNorm) / scale, 0, 1),
        iy: clamp((py - tyNorm) / scale, 0, 1),
      }};
      updateLoupe();
    }}
    if (!dragMode) return;
    if (dragMode === "split") {{
      pos = clamp((px - txNorm) / scale, 0, 1);
      applyTransform();
    }} else if (dragMode === "pan") {{
      txNorm = clamp(startTx + (e.clientX - startX) / w, 1 - scale, 0);
      tyNorm = clamp(startTy + (e.clientY - startY) / h, 1 - scale, 0);
      applyTransform();
    }}
  }});

  const endDrag = () => {{
    dragMode = null;
    vp.classList.remove("panning");
  }};
  vp.addEventListener("pointerup", endDrag);
  vp.addEventListener("pointercancel", endDrag);
  vp.addEventListener("pointerleave", () => {{
    if (!dragMode && loupeOn) {{
      hoverCoord = null;
      updateLoupe();
    }}
  }});
}}

function cardHtml(title, right, src, aspect) {{
  return `
    <div class="card">
      <div class="card-h"><span>${{title}}</span><span>${{right}}</span></div>
      <div class="zoom-viewport" style="aspect-ratio:${{aspect}};">
        <div class="zoom-content"><img src="${{src}}" alt="${{title}}" /></div>
        <div class="loupe-lens" style="background-image:url('${{src}}')"><div class="loupe-cross"></div><span class="loupe-badge"></span></div>
      </div>
    </div>`;
}}

function renderStage(it) {{
  const aspect = (it.width && it.height) ? `${{it.width}} / ${{it.height}}` : "3 / 2";
  if (!it.before_url) {{
    stageEl.innerHTML = cardHtml("基线快照 Baseline", it.size, it.after_url, aspect);
    stageEl.querySelectorAll(".zoom-viewport").forEach((vp) => bindViewportEvents(vp, false));
    applyTransform();
    return;
  }}
  if (mode === "split") {{
    const maxW = it.width && it.height ? Math.min(it.width * 1.45, Math.max(460, Math.round((window.innerHeight * 0.72) * (it.width / it.height)))) : 960;
    stageEl.innerHTML = `
      <div class="split-frame" style="width:min(100%, ${{maxW}}px);">
        <div class="zoom-viewport" id="splitWrap" style="aspect-ratio:${{aspect}};">
          <div class="zoom-content">
            <img src="${{it.before_url}}" alt="修改前" />
            <div class="split-after" id="splitAfter"><img src="${{it.after_url}}" alt="修改后" /></div>
          </div>
          <div class="handle" id="handle"></div>
          <div class="handle-grab" id="handleGrab" title="拖动调整拉帘（Shift+拖动也可）"><div class="handle-knob">⇆</div></div>
          <span class="tag left">修改前 Before</span>
          <span class="tag right">修改后 After</span>
          <div class="loupe-lens" data-split="1">
            <div class="loupe-half before" style="background-image:url('${{it.before_url}}')"></div>
            <div class="loupe-half after" style="background-image:url('${{it.after_url}}')"></div>
            <div class="loupe-divider"></div>
            <div class="loupe-cross"></div>
            <span class="loupe-badge"></span>
          </div>
        </div>
      </div>`;
    bindViewportEvents(document.getElementById("splitWrap"), true);
    applyTransform();
    return;
  }}
  if (mode === "sbs") {{
    stageEl.innerHTML = `
      <div class="sbs-grid three">
        ${{cardHtml("修改前 Before", it.size, it.before_url, aspect)}}
        ${{cardHtml("修改后 After", it.size, it.after_url, aspect)}}
        ${{cardHtml("差异热力 Diff ×4", `${{it.stats.changed_pct.toFixed(1)}}%`, it.heatmap_url, aspect)}}
      </div>`;
  }} else if (mode === "diff") {{
    stageEl.innerHTML = `
      <div class="sbs-grid">
        ${{cardHtml("差异热力图 Diff ×4", `均值Δ ${{it.stats.mean_delta.toFixed(2)}}`, it.heatmap_url, aspect)}}
        ${{cardHtml("修改后 After", it.size, it.after_url, aspect)}}
      </div>`;
  }} else {{
    stageEl.innerHTML = `
      <div class="sbs-grid">
        ${{cardHtml("变化区域叠加 Overlay", `${{it.stats.changed_pct.toFixed(1)}}%`, it.overlay_url, aspect)}}
        ${{cardHtml("修改前 Before", it.size, it.before_url, aspect)}}
      </div>`;
  }}
  stageEl.querySelectorAll(".zoom-viewport").forEach((vp) => bindViewportEvents(vp, false));
  applyTransform();
}}

function render() {{
  renderTabs();
  renderModes();
  const it = ITEMS[idx];
  renderStats(it);
  renderStage(it);
}}

zOutBtn.onclick = () => setZoom(scale / 1.35, 0.5, 0.5);
zInBtn.onclick = () => setZoom(scale * 1.35, 0.5, 0.5);
zResetBtn.onclick = resetZoom;
zOneBtn.onclick = () => {{
  const it = ITEMS[idx];
  const vp = stageEl.querySelector(".zoom-viewport");
  if (!it || !vp || !it.width) return;
  const target = clamp(it.width / Math.max(1, vp.clientWidth), 1, 8);
  setZoom(target, 0.5, 0.5);
}};
zCrispBtn.onclick = () => {{ crisp = !crisp; updateZoomToolbar(); }};
zLoupeBtn.onclick = () => {{
  loupeOn = !loupeOn;
  if (!loupeOn) hoverCoord = null;
  applyTransform();
}};
zLoupeMagBtn.onclick = () => {{
  loupeMagIdx = (loupeMagIdx + 1) % LOUPE_MAGS.length;
  updateZoomToolbar();
  updateLoupe();
}};

document.addEventListener("keydown", (e) => {{
  if (e.key === "ArrowLeft") {{ idx = (idx - 1 + ITEMS.length) % ITEMS.length; resetZoom(); render(); }}
  else if (e.key === "ArrowRight") {{ idx = (idx + 1) % ITEMS.length; resetZoom(); render(); }}
  else if (HAS_BEFORE && e.key === "1") {{ mode = "split"; hoverCoord = null; render(); }}
  else if (e.key === "2") {{ mode = "sbs"; hoverCoord = null; render(); }}
  else if (HAS_BEFORE && e.key === "3") {{ mode = "diff"; hoverCoord = null; render(); }}
  else if (HAS_BEFORE && e.key === "4") {{ mode = "overlay"; hoverCoord = null; render(); }}
  else if (e.key === "+" || e.key === "=") setZoom(scale * 1.35, 0.5, 0.5);
  else if (e.key === "-" || e.key === "_") setZoom(scale / 1.35, 0.5, 0.5);
  else if (e.key === "0") resetZoom();
  else if (e.key === "z" || e.key === "Z") {{
    loupeOn = !loupeOn;
    if (!loupeOn) hoverCoord = null;
    applyTransform();
  }}
}});

render();
</script>
</body>
</html>
"""
    out_path.write_text(page, encoding="utf-8")


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate PortSim SxS images and interactive HTML report.")
    parser.add_argument("--before", help="Directory containing baseline screenshots + manifest.json")
    parser.add_argument("--after", required=True, help="Directory containing current screenshots + manifest.json")
    parser.add_argument("--out", required=True, help="Output directory for SxS PNGs and HTML report")
    parser.add_argument("--title", default="PortSim 修改前后视觉对比 (SxS)")
    parser.add_argument("--note", default="")
    parser.add_argument("--gain", type=float, default=4.0, help="Diff amplification factor (default: 4.0)")
    args = parser.parse_args()

    after_dir = Path(args.after).resolve()
    after_manifest_path = after_dir / "manifest.json"
    if not after_manifest_path.exists():
        raise FileNotFoundError(f"Missing manifest.json in {after_dir}")
    after_meta = json.loads(after_manifest_path.read_text(encoding="utf-8"))

    before_dir: Optional[Path] = None
    before_meta: Optional[Dict] = None
    before_views: Dict[str, Dict] = {}
    if args.before:
        cand = Path(args.before).resolve()
        if (cand / "manifest.json").exists():
            before_dir = cand
            before_meta = json.loads((cand / "manifest.json").read_text(encoding="utf-8"))
            before_views = {v["id"]: v for v in before_meta.get("views", [])}

    out_dir = Path(args.out).resolve()
    out_dir.mkdir(parents=True, exist_ok=True)

    strips: List[Image.Image] = []
    report_items: List[Dict] = []
    summary_rows: List[Dict] = []

    for v in after_meta.get("views", []):
        vid = v["id"]
        label = v.get("label", vid)
        after_img = Image.open(after_dir / v["file"]).convert("RGB")
        before_img: Optional[Image.Image] = None
        heatmap: Optional[Image.Image] = None
        overlay: Optional[Image.Image] = None
        stats: Optional[Dict[str, float]] = None

        if before_dir is not None and vid in before_views:
            bf = before_dir / before_views[vid]["file"]
            if bf.exists():
                before_img = Image.open(bf).convert("RGB")
                heatmap, overlay, stats = compute_diff(before_img, after_img, gain=args.gain)

        strip = draw_panel_strip(label, before_img, after_img, heatmap, stats)
        strip_path = out_dir / f"sxs-{vid}.png"
        strip.save(strip_path, format="PNG", optimize=True)
        strips.append(strip)

        report_items.append(
            {
                "id": vid,
                "label": label,
                "size": f"{after_img.width}×{after_img.height}",
                "width": after_img.width,
                "height": after_img.height,
                "before_url": img_to_data_url(before_img) if before_img is not None else None,
                "after_url": img_to_data_url(after_img),
                "heatmap_url": img_to_data_url(heatmap, fmt="PNG") if heatmap is not None else None,
                "overlay_url": img_to_data_url(overlay) if overlay is not None else None,
                "stats": stats,
            }
        )
        summary_rows.append(
            {
                "id": vid,
                "label": label,
                "strip": str(strip_path),
                "stats": stats,
            }
        )

    subtitle = args.note or (
        f"画质: {after_meta.get('quality', '均衡')}  ·  "
        f"{'对比完成' if before_meta else '首次基线快照'}  ·  "
        f"视图数: {len(strips)}"
    )
    overview = build_overview_sheet(strips, args.title, subtitle)
    overview_path = out_dir / "sxs-overview.png"
    overview.save(overview_path, format="PNG", optimize=True)

    html_path = out_dir / "sxs-report.html"
    build_html_report(report_items, args.title, args.note, before_meta, after_meta, html_path)

    summary = {
        "createdAt": dt.datetime.now().isoformat(),
        "hasBefore": before_meta is not None,
        "overview": str(overview_path),
        "reportHtml": str(html_path),
        "views": summary_rows,
    }
    (out_dir / "summary.json").write_text(json.dumps(summary, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(summary, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
