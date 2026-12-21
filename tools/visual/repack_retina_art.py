#!/usr/bin/env python3
"""Deterministically repack local lossless PNG masters into Retina WebP assets:
- 15 banners (9 event/vote + 6 epilogue): 1280x720 PNG -> 800x450 WebP q=62
- 6 character portraits: 1024x1024 PNG -> 256x256 WebP q=76
- Preserves existing INTRO_HERO_BANNER (960x600 WebP) verbatim.
- Generates a 2x Retina zoom before/after plate at .sxs/retina-art/retina-art-sxs-plate.png.
"""
import base64
import io
import json
from pathlib import Path
import re
import shutil
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[2]
BANNERS_SRC = ROOT / "art/source/banners"
EPILOGUES_SRC = BANNERS_SRC / "epilogues"
PORTRAITS_SRC = ROOT / "art/source/portraits"
OUT_SXS = ROOT / ".sxs/retina-art"
ART_DIR = Path(
    "/home/x1-lite/.gemini/antigravity/brain/368f2202-a2b2-4c6a-abf8-a9a3f0da0533"
)
FONT_PATH = "/usr/share/fonts/google-noto-sans-cjk-vf-fonts/NotoSansCJK-VF.ttc"

BANNER_IDS = [
    "event0_ferry",
    "event1_silence",
    "event2_opinions",
    "event3_pedal",
    "event4_generation",
    "vote0_custody",
    "vote1_reject",
    "vote2_extend",
    "vote3_partition",
]
EPILOGUE_IDS = [
    "costly_freedom",
    "brave_new_zoo",
    "glass_panopticon",
    "cyber_kowloon",
    "lotus_in_glass",
    "digital_vassal",
]
PORTRAIT_IDS = ["zhou", "tang", "lin", "xiaoman", "tangyi", "linbo"]


def load_font(size: int, bold: bool = False):
    f = ImageFont.truetype(FONT_PATH, size)
    if bold and hasattr(f, "set_variation_by_name"):
        try:
            f.set_variation_by_name("Bold")
        except Exception:
            pass
    return f


def extract_data_uri(ts_text: str, key: str) -> str:
    # Matches either `key: "data:..."` or `"key": "data:..."`
    m = re.search(rf'(?:^|\s)"?{re.escape(key)}"?\s*:\s*"(data:image/webp;base64,[^"]+)"', ts_text)
    if not m:
        raise ValueError(f"Could not find existing data URI for key={key}")
    return m.group(1)


def extract_const_uri(ts_text: str, const_name: str) -> str:
    m = re.search(rf'export\s+const\s+{re.escape(const_name)}\s*=\s*"(data:image/webp;base64,[^"]+)"', ts_text)
    if not m:
        raise ValueError(f"Could not find existing const {const_name}")
    return m.group(1)


def decode_data_uri(uri: str) -> Image.Image:
    _, b64 = uri.split(",", 1)
    return Image.open(io.BytesIO(base64.b64decode(b64))).convert("RGB")


def encode_webp_uri(im: Image.Image, quality: int) -> tuple[str, int]:
    buf = io.BytesIO()
    im.save(buf, format="WEBP", quality=quality, method=6)
    raw = buf.getvalue()
    return "data:image/webp;base64," + base64.b64encode(raw).decode("ascii"), len(raw)


def main() -> None:
    OUT_SXS.mkdir(parents=True, exist_ok=True)
    banners_ts_path = ROOT / "banners.ts"
    portraits_ts_path = ROOT / "portraits.ts"
    old_banners_ts = banners_ts_path.read_text(encoding="utf-8")
    old_portraits_ts = portraits_ts_path.read_text(encoding="utf-8")

    # Preserve INTRO_HERO_BANNER verbatim (960x600 WebP).
    intro_hero_uri = extract_const_uri(old_banners_ts, "INTRO_HERO_BANNER")
    intro_im = decode_data_uri(intro_hero_uri)
    assert intro_im.size == (960, 600), f"Unexpected INTRO_HERO_BANNER size: {intro_im.size}"

    # Capture old images for side-by-side 2x Retina zoom comparison before overwriting.
    compare_banners = ["event0_ferry", "vote1_reject", "costly_freedom"]
    old_samples: dict[str, Image.Image] = {}
    for k in compare_banners:
        old_samples[k] = decode_data_uri(extract_data_uri(old_banners_ts, k))
    compare_portraits = ["zhou", "tang"]
    for k in compare_portraits:
        old_samples[f"portrait_{k}"] = decode_data_uri(extract_data_uri(old_portraits_ts, k))

    # Repack 9 event/vote banners (1280x720 -> 800x450 q=62).
    new_banners: dict[str, str] = {}
    banner_sizes: dict[str, int] = {}
    new_samples: dict[str, Image.Image] = {}
    for bid in BANNER_IDS:
        src_path = BANNERS_SRC / f"{bid}.png"
        src = Image.open(src_path).convert("RGB")
        assert src.size == (1280, 720), f"Unexpected size for {src_path}: {src.size}"
        out = src.resize((800, 450), Image.Resampling.LANCZOS)
        out = out.filter(ImageFilter.UnsharpMask(radius=0.9, percent=55, threshold=2))
        uri, sz = encode_webp_uri(out, quality=62)
        new_banners[bid] = uri
        banner_sizes[bid] = sz
        if bid in compare_banners:
            new_samples[bid] = out
        print(f"[BANNER] {bid}: 1280x720 -> 800x450 | {sz} B | uriLen={len(uri)}")

    # Repack 6 epilogue banners (1280x720 -> 800x450 q=62).
    new_epilogues: dict[str, str] = {}
    epilogue_sizes: dict[str, int] = {}
    for eid in EPILOGUE_IDS:
        src_path = EPILOGUES_SRC / f"{eid}.png"
        src = Image.open(src_path).convert("RGB")
        assert src.size == (1280, 720), f"Unexpected size for {src_path}: {src.size}"
        out = src.resize((800, 450), Image.Resampling.LANCZOS)
        out = out.filter(ImageFilter.UnsharpMask(radius=0.9, percent=55, threshold=2))
        uri, sz = encode_webp_uri(out, quality=62)
        new_epilogues[eid] = uri
        epilogue_sizes[eid] = sz
        if eid in compare_banners:
            new_samples[eid] = out
        print(f"[EPILOGUE] {eid}: 1280x720 -> 800x450 | {sz} B | uriLen={len(uri)}")

    # Repack 6 portraits (1024x1024 -> 256x256 q=76).
    new_portraits: dict[str, str] = {}
    portrait_sizes: dict[str, int] = {}
    for pid in PORTRAIT_IDS:
        src_path = PORTRAITS_SRC / f"{pid}.png"
        src = Image.open(src_path).convert("RGB")
        w, h = src.size
        s = min(w, h)
        left, top = (w - s) // 2, (h - s) // 2
        sq = src.crop((left, top, left + s, top + s))
        out = sq.resize((256, 256), Image.Resampling.LANCZOS)
        out = out.filter(ImageFilter.UnsharpMask(radius=0.8, percent=45, threshold=2))
        uri, sz = encode_webp_uri(out, quality=76)
        new_portraits[pid] = uri
        portrait_sizes[pid] = sz
        if pid in compare_portraits:
            new_samples[f"portrait_{pid}"] = out
        print(f"[PORTRAIT] {pid}: {w}x{h} -> 256x256 | {sz} B | uriLen={len(uri)}")

    # Emit banners.ts (preserving exact types/exports & INTRO_HERO_BANNER verbatim).
    banners_lines = [
        "export type BannerId =",
        *[f'  | "{bid}"' for bid in BANNER_IDS],
        "",
    ]
    banners_lines[-2] += ";"
    banners_lines.extend([
        "export const BANNERS: Record<BannerId, string> = {",
        *[f'  {json.dumps(bid)}: {json.dumps(new_banners[bid])},' for bid in BANNER_IDS],
        "};",
        "",
        "const EVENT_IDS: readonly BannerId[] = [",
        '  "event0_ferry",',
        '  "event1_silence",',
        '  "event2_opinions",',
        '  "event3_pedal",',
        '  "event4_generation",',
        "];",
        "",
        "const VOTE_IDS: readonly BannerId[] = [",
        '  "vote0_custody",',
        '  "vote1_reject",',
        '  "vote2_extend",',
        '  "vote3_partition",',
        "];",
        "",
        "export function eventBannerImg(eventIndex: number): string {",
        "  const id = EVENT_IDS[eventIndex];",
        '  if (!id) return "";',
        '  return `<img class="story-banner" src="${BANNERS[id]}" alt="" aria-hidden="true" width="800" height="450" decoding="async">`;',
        "}",
        "",
        "export function voteBannerImg(optionIndex: number): string {",
        "  const id = VOTE_IDS[optionIndex];",
        '  if (!id) return "";',
        '  return `<img class="story-banner" src="${BANNERS[id]}" alt="" aria-hidden="true" width="800" height="450" decoding="async">`;',
        "}",
        "",
        "export type EpilogueBannerId =",
        *[f'  | "{eid}"' for eid in EPILOGUE_IDS],
        "",
    ])
    banners_lines[-2] += ";"
    banners_lines.extend([
        "export const EPILOGUE_BANNERS: Record<EpilogueBannerId, string> = {",
        *[f'  {json.dumps(eid)}: {json.dumps(new_epilogues[eid])},' for eid in EPILOGUE_IDS],
        "};",
        "",
        "export function epilogueBannerImg(id: EpilogueBannerId): string {",
        "  const src = EPILOGUE_BANNERS[id];",
        '  if (!src) return "";',
        '  return `<img class="story-banner epilogue-banner" src="${src}" alt="" aria-hidden="true" width="800" height="450" decoding="async">`;',
        "}",
        "",
        f"export const INTRO_HERO_BANNER = {json.dumps(intro_hero_uri)};",
        "",
    ])
    banners_ts_path.write_text("\n".join(banners_lines), encoding="utf-8")

    # Emit portraits.ts (keeping width="44" height="44" CSS display attrs on avatarImg).
    portraits_ts = f'''export type PortraitId =
  | "zhou"
  | "tang"
  | "lin"
  | "xiaoman"
  | "tangyi"
  | "linbo";

export const PORTRAITS: Record<PortraitId, string> = {{
  zhou: {json.dumps(new_portraits["zhou"])},
  tang: {json.dumps(new_portraits["tang"])},
  lin: {json.dumps(new_portraits["lin"])},
  xiaoman: {json.dumps(new_portraits["xiaoman"])},
  tangyi: {json.dumps(new_portraits["tangyi"])},
  linbo: {json.dumps(new_portraits["linbo"])},
}};

export const HOUSEHOLD_PORTRAITS: readonly [
  readonly [PortraitId, PortraitId],
  readonly [PortraitId, PortraitId],
  readonly [PortraitId, PortraitId],
] = [
  ["zhou", "xiaoman"],
  ["tang", "tangyi"],
  ["lin", "linbo"],
];

export function speakerPortraitId(text: string): PortraitId | null {{
  if (text.includes("老周")) return "zhou";
  if (text.includes("阿棠")) return "tang";
  if (text.includes("林岚")) return "lin";
  if (text.includes("小满")) return "xiaoman";
  if (text.includes("唐姨")) return "tangyi";
  if (text.includes("林伯")) return "linbo";
  return null;
}}

export function avatarImg(id: PortraitId, cls = "avatar"): string {{
  return `<img class="${{cls}}" src="${{PORTRAITS[id]}}" alt="" aria-hidden="true" width="44" height="44" decoding="async">`;
}}

export function householdAvatarPair(
  index: number,
  cls = "avatar-pair",
): string {{
  const pair = HOUSEHOLD_PORTRAITS[index] ?? HOUSEHOLD_PORTRAITS[0];
  return `<span class="${{cls}}" aria-hidden="true">${{avatarImg(pair[0], "avatar avatar-lead")}}${{avatarImg(pair[1], "avatar avatar-kin")}}</span>`;
}}

export function portraitQuote(who: string, words: string): string {{
  const id = speakerPortraitId(who) ?? speakerPortraitId(words);
  if (!id) return `<blockquote><strong>${{who}}</strong>${{words}}</blockquote>`;
  return `<blockquote class="quote-avatar">${{avatarImg(id, "avatar")}}<div class="quote-body"><strong>${{who}}</strong>${{words}}</div></blockquote>`;
}}
'''
    portraits_ts_path.write_text(portraits_ts, encoding="utf-8")

    # Build 2x Retina Zoom comparison plate (Before vs After center crops).
    rows = [
        ("event0_ferry", "危机横幅 · 最后一班渡轮（480×270 vs 800×450，中央 2× 放大）", (0.28, 0.18, 0.72, 0.82), (420, 260)),
        ("vote1_reject", "公投横幅 · 否决协议（480×270 vs 800×450，中央 2× 放大）", (0.28, 0.18, 0.72, 0.82), (420, 260)),
        ("costly_freedom", "尾声横幅 · 昂贵的自由（480×270 vs 800×450，中央 2× 放大）", (0.28, 0.18, 0.72, 0.82), (420, 260)),
        ("portrait_zhou", "角色头像 · 老周（160×160 vs 256×256，全像放大）", (0.0, 0.0, 1.0, 1.0), (260, 260)),
        ("portrait_tang", "角色头像 · 阿棠（160×160 vs 256×256，全像放大）", (0.0, 0.0, 1.0, 1.0), (260, 260)),
    ]
    pad, hdr_h, gap, lbl_h = 28, 86, 20, 30
    row_w = 420 * 2 + 18
    W = pad * 2 + row_w
    # 3 banner rows + 1 side-by-side portrait row
    H = hdr_h + pad + 3 * (lbl_h + 260 + gap) + (lbl_h + 260 + pad)
    plate = Image.new("RGB", (W, H), (14, 24, 32))
    dr = ImageDraw.Draw(plate)
    dr.text((pad, 18), "《潮汐：临湾港》1.8.0-x1.31 · 本地母版直出 Retina 高清包对比", fill=(243, 235, 221), font=load_font(25, True))
    tot_b = sum(banner_sizes.values()) + sum(epilogue_sizes.values())
    tot_p = sum(portrait_sizes.values())
    dr.text(
        (pad, 54),
        f"15 张横幅 1280×720 → 800×450 ({tot_b/1024:.1f} KiB) · 6 张头像 1024×1024 → 256×256 ({tot_p/1024:.1f} KiB) · 零联网零 AI 伪影",
        fill=(158, 198, 206),
        font=load_font(15),
    )

    y = hdr_h
    for key, title, frac, size in rows[:3]:
        dr.text((pad, y + 4), title, fill=(116, 206, 202), font=load_font(15, True))
        y_img = y + lbl_h
        for col, (tag, im_src, col_rgb) in enumerate([
            ("改前 480×270", old_samples[key], (235, 160, 120)),
            ("改后 800×450", new_samples[key], (120, 230, 190)),
        ]):
            iw, ih = im_src.size
            box = (int(iw * frac[0]), int(ih * frac[1]), int(iw * frac[2]), int(ih * frac[3]))
            crop = im_src.crop(box).resize(size, Image.Resampling.LANCZOS)
            x = pad + col * (size[0] + 18)
            plate.paste(crop, (x, y_img))
            dr.rectangle([x, y_img, x + size[0], y_img + size[1]], outline=(52, 78, 96), width=2)
            dr.rectangle([x + 6, y_img + 6, x + 114, y_img + 28], fill=(14, 24, 32))
            dr.text((x + 12, y_img + 8), tag, fill=col_rgb, font=load_font(13, True))
        y += lbl_h + size[1] + gap

    # Row 4: Two portraits side by side (Zhou Before/After on left, Tang Before/After on right)
    p_sz = 200
    pair_specs = [
        ("portrait_zhou", "老周 160×160 → 256×256", pad),
        ("portrait_tang", "阿棠 160×160 → 256×256", pad + p_sz * 2 + 38),
    ]
    for key, title, base_x in pair_specs:
        dr.text((base_x, y + 4), title, fill=(116, 206, 202), font=load_font(15, True))
        y_img = y + lbl_h
        for col, (tag, im_src, col_rgb) in enumerate([
            ("改前", old_samples[key], (235, 160, 120)),
            ("改后", new_samples[key], (120, 230, 190)),
        ]):
            x = base_x + col * (p_sz + 10)
            up = im_src.resize((p_sz, p_sz), Image.Resampling.LANCZOS)
            plate.paste(up, (x, y_img))
            dr.rectangle([x, y_img, x + p_sz, y_img + p_sz], outline=(52, 78, 96), width=2)
            dr.rectangle([x + 6, y_img + 6, x + 52, y_img + 26], fill=(14, 24, 32))
            dr.text((x + 12, y_img + 8), tag, fill=col_rgb, font=load_font(13, True))

    plate_path = OUT_SXS / "retina-art-sxs-plate.png"
    plate.save(plate_path, optimize=True)
    shutil.copy2(plate_path, ART_DIR / "retina-art-sxs-plate.png")
    print(f"Saved plate: {plate_path} ({plate.size})")
    print(
        f"SUMMARY: 9 event/vote={sum(banner_sizes.values())} B | "
        f"6 epilogue={sum(epilogue_sizes.values())} B | "
        f"6 portraits={sum(portrait_sizes.values())} B | "
        f"banners_ts={banners_ts_path.stat().st_size} B | "
        f"portraits_ts={portraits_ts_path.stat().st_size} B"
    )


if __name__ == "__main__":
    main()
