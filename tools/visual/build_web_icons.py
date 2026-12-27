#!/usr/bin/env python3
"""Deterministically generate static PWA icons and OpenGraph cover PNGs for dist-web/."""

from pathlib import Path
import subprocess
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
OUT_DIR = ROOT / "art" / "runtime" / "web"
CONCEPT_01 = ROOT / "docs" / "concepts" / "harbor" / "01.png"
CONCEPT_02 = ROOT / "docs" / "concepts" / "harbor" / "02.png"
LOCAL_BANNER = ROOT / ".local" / "taptap-xhs-kit" / ".raw" / "raw-banner-1920x1080.png"
DEFAULT_CJK_FONT = Path("/usr/share/fonts/google-noto-sans-cjk-vf-fonts/NotoSansCJK-VF.ttc")


def load_font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    candidates: list[Path] = []
    if DEFAULT_CJK_FONT.exists():
        candidates.append(DEFAULT_CJK_FONT)
    try:
        out = subprocess.check_output(
            ["fc-match", "-f", "%{file}", ":lang=zh:weight=" + ("bold" if bold else "regular")],
            text=True,
            stderr=subprocess.DEVNULL,
        ).strip()
        if out:
            p = Path(out)
            if p.exists() and p not in candidates:
                candidates.append(p)
    except Exception:
        pass
    for font_path in candidates:
        try:
            font = ImageFont.truetype(str(font_path), size=size)
            if hasattr(font, "set_variation_by_name"):
                for name in (("Bold", "SemiBold") if bold else ("Medium", "Regular")):
                    try:
                        font.set_variation_by_name(name)
                        break
                    except Exception:
                        continue
            return font
        except Exception:
            continue
    return ImageFont.load_default()


def save_quantized_png(img: Image.Image, target: Path, colors: int = 256) -> None:
    rgb = img.convert("RGB")
    pal = rgb.quantize(colors=colors, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.FLOYDSTEINBERG)
    pal.save(target, format="PNG", optimize=True)


def build_icons() -> None:
    src = Image.open(CONCEPT_01).convert("RGB")
    w, h = src.size
    # Crop lower harbor focal square: (0, 512, 1024, 1536) for 1024x1536
    side = min(w, h)
    top = max(0, h - side)
    left = (w - side) // 2
    square = src.crop((left, top, left + side, top + side))

    for name, dim in [
        ("icon-512.png", 512),
        ("icon-192.png", 192),
        ("apple-touch-icon.png", 180),
    ]:
        resized = square.resize((dim, dim), Image.Resampling.LANCZOS)
        out_path = OUT_DIR / name
        save_quantized_png(resized, out_path, colors=256)
        size_kb = out_path.stat().st_size / 1024
        print(f"wrote {out_path.relative_to(ROOT)} ({dim}x{dim}, {size_kb:.1f} KiB)")


def center_crop_to_aspect(img: Image.Image, target_w: int, target_h: int) -> Image.Image:
    w, h = img.size
    target_ratio = target_w / target_h
    cur_ratio = w / h
    if cur_ratio > target_ratio:
        new_w = int(round(h * target_ratio))
        x0 = (w - new_w) // 2
        return img.crop((x0, 0, x0 + new_w, h))
    new_h = int(round(w / target_ratio))
    y0 = (h - new_h) // 2
    return img.crop((0, y0, w, y0 + new_h))


def build_og_cover() -> None:
    src_path = LOCAL_BANNER if LOCAL_BANNER.exists() else CONCEPT_02
    base = Image.open(src_path).convert("RGBA")
    cropped = center_crop_to_aspect(base, 1200, 630).resize((1200, 630), Image.Resampling.LANCZOS)

    # Smooth continuous bottom-left dark-teal vignette (zero hard seams).
    overlay = Image.new("RGBA", (1200, 630), (0, 0, 0, 0))
    px = overlay.load()
    for y in range(630):
        vy = max(0.0, min(1.0, (y - 250) / 380.0))
        vy_s = vy * vy * (3.0 - 2.0 * vy)  # smoothstep
        for x in range(1200):
            vx = max(0.0, min(1.0, 1.0 - (x - 160) / 900.0))
            vx_s = vx * vx * (3.0 - 2.0 * vx)  # smoothstep
            bottom_band = vy_s * 0.56
            corner_glow = vy_s * vx_s * 0.72
            alpha = int(max(0.0, min(0.84, max(bottom_band, corner_glow))) * 255)
            px[x, y] = (8, 30, 42, alpha)

    composed = Image.alpha_composite(cropped, overlay)
    draw = ImageDraw.Draw(composed)

    # Warm amber accent bar above title
    draw.rounded_rectangle([(64, 434), (132, 441)], radius=3, fill=(245, 181, 82, 255))

    title_font = load_font(64, bold=True)
    sub_font = load_font(28, bold=False)

    title = "潮汐：临湾港"
    subtitle = "近未来微缩海港城市建设与社会模拟"

    # Soft shadow for extra separation on sunlit roofs
    draw.text((66, 456), title, font=title_font, fill=(6, 22, 30, 190))
    draw.text((64, 454), title, font=title_font, fill=(255, 250, 240, 255))
    draw.text((66, 540), subtitle, font=sub_font, fill=(6, 22, 30, 190))
    draw.text((64, 538), subtitle, font=sub_font, fill=(255, 211, 132, 255))

    out_path = OUT_DIR / "og-cover.png"
    save_quantized_png(composed, out_path, colors=256)
    size_kb = out_path.stat().st_size / 1024
    print(f"wrote {out_path.relative_to(ROOT)} (1200x630, {size_kb:.1f} KiB, source={src_path.relative_to(ROOT)})")


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    build_icons()
    build_og_cover()


if __name__ == "__main__":
    main()
