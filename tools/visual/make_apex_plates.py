#!/usr/bin/env python3
"""Generate clean high-DPI comparison plates for PortSim 1.8.0-x1.7 Apex WebGL 2 Ceiling."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

FONT_PATH = "/usr/share/fonts/google-noto-sans-cjk-vf-fonts/NotoSansCJK-VF.ttc"
BEFORE = Path(".sxs/apex-before")
AFTER = Path(".sxs/apex-after")

BG = (14, 24, 32)
CARD = (22, 36, 48)
TEXT = (243, 235, 221)
SUB = (158, 198, 206)
ACCENT = (116, 206, 202)
AMBER = (245, 181, 82)
BORDER = (52, 78, 96)


def font(size: int, bold: bool = False):
    f = ImageFont.truetype(FONT_PATH, size)
    if bold and hasattr(f, "set_variation_by_name"):
        try:
            f.set_variation_by_name("Bold")
        except Exception:
            pass
    return f


def fit_crop(img: Image.Image, target_w: int, target_h: int) -> Image.Image:
    return img.resize((target_w, target_h), Image.Resampling.LANCZOS)


def crop_norm(img: Image.Image, box: tuple[float, float, float, float], tw: int, th: int) -> Image.Image:
    w, h = img.size
    crop = img.crop((int(w * box[0]), int(h * box[1]), int(w * box[2]), int(h * box[3])))
    return crop.resize((tw, th), Image.Resampling.LANCZOS)


def draw_badge(draw: ImageDraw.ImageDraw, x: int, y: int, text: str, bg_col):
    f = font(18, bold=True)
    bb = draw.textbbox((0, 0), text, font=f)
    tw, th = bb[2] - bb[0], bb[3] - bb[1]
    pad_x, pad_y = 12, 6
    draw.rounded_rectangle(
        [x, y, x + tw + pad_x * 2, y + th + pad_y * 2],
        radius=8,
        fill=bg_col,
    )
    draw.text((x + pad_x, y + pad_y - 2), text, fill=(14, 24, 32), font=f)


def build_sxs_plate():
    rows = [
        ("bay-reef-refraction", "海湾浅海（正午 13:00）· 透明折射水体 / 水下焦散礁石 / 浪花圈 / 货轮水线"),
        ("pavilion-sunset-msaa", "东南滨海亭（落日 18:20）· 釉青瓦 DXT5 图集 / 4× HDR MSAA / 半分辨率 GTAO"),
        ("dock-vessel-waterline", "港口码头（清晨 07:30）· 集装箱锁件 / 华伦桁架细缆 MSAA / 微缩车模"),
    ]
    cw, ch = 880, 550
    gap = 24
    pad = 32
    hdr_h = 84
    row_lbl_h = 40
    total_w = pad * 2 + cw * 2 + gap
    total_h = hdr_h + pad + len(rows) * (row_lbl_h + ch + gap)

    canvas = Image.new("RGB", (total_w, total_h), BG)
    draw = ImageDraw.Draw(canvas)
    draw.text(
        (pad, 20),
        "《潮汐：临湾港》1.8.0-x1.7 · WebGL 2 极限画质同机位对比（1.8.0-x1.6 高画质 vs 1.8.0-x1.7 极致）",
        fill=TEXT,
        font=font(28, bold=True),
    )
    draw.text(
        (pad, 58),
        "AMD Radeon 780M 实机实时渲染 · 4× HDR MSAA · 半分辨率双边 GTAO · 10 步接触阴影 · DXT5 建筑图集 · 比尔-朗伯透明折射水体",
        fill=SUB,
        font=font(17),
    )

    y = hdr_h
    for rid, caption in rows:
        draw.text((pad, y + 6), caption, fill=AMBER, font=font(20, bold=True))
        y += row_lbl_h
        im_b = fit_crop(Image.open(BEFORE / f"{rid}.png").convert("RGB"), cw, ch)
        im_a = fit_crop(Image.open(AFTER / f"{rid}.png").convert("RGB"), cw, ch)
        canvas.paste(im_b, (pad, y))
        canvas.paste(im_a, (pad + cw + gap, y))
        draw.rectangle([pad, y, pad + cw, y + ch], outline=BORDER, width=2)
        draw.rectangle([pad + cw + gap, y, pad + cw * 2 + gap, y + ch], outline=ACCENT, width=2)
        draw_badge(draw, pad + 14, y + 14, "改前 · 1.8.0-x1.6 高画质 (0× MSAA)", (226, 212, 188))
        draw_badge(draw, pad + cw + gap + 14, y + 14, "改后 · 1.8.0-x1.7 极致 (4× MSAA + GTAO)", ACCENT)
        y += ch + gap

    out = AFTER / "apex-webgl2-ceiling-sxs.png"
    canvas.save(out, optimize=True)
    print(f"Saved {out} ({canvas.size})")


def build_detail_plate():
    cw, ch = 580, 420
    gap = 24
    pad = 32
    hdr_h = 84
    lbl_h = 34
    total_w = pad * 2 + cw * 3 + gap * 2
    total_h = hdr_h + pad + (lbl_h + ch + gap) * 2

    canvas = Image.new("RGB", (total_w, total_h), BG)
    draw = ImageDraw.Draw(canvas)
    draw.text(
        (pad, 20),
        "《潮汐：临湾港》1.8.0-x1.7 · 关键微距工艺特写（局部放大核验）",
        fill=TEXT,
        font=font(28, bold=True),
    )
    draw.text(
        (pad, 58),
        "水下焦散礁石折射与泡沫圈 · DXT5 釉青瓦筒瓦/混凝土拼缝 · 4× MSAA 细缆与微缩合金车模 · 夜间防过曝与跨海列车",
        fill=SUB,
        font=font(17),
    )

    items = [
        (AFTER / "bay-reef-refraction.png", (0.04, 0.36, 0.62, 0.94), "1. 比尔-朗伯浅海折射 + 水下礁石焦散 + 船壳泡沫圈"),
        (AFTER / "pavilion-sunset-msaa.png", (0.28, 0.42, 0.72, 0.90), "2. 东南滨海亭 · DXT5 釉青筒瓦 + 4× MSAA 金色宝顶"),
        (AFTER / "dock-vessel-waterline.png", (0.24, 0.14, 0.88, 0.78), "3. 码头集装箱锁件 / 华伦桁架细缆 / 白色水线条"),
        (AFTER / "crosswalk-traffic-close.png", (0.00, 0.04, 0.70, 0.78), "4. 斑马线圆润行人 + 斜窗微缩车 + 10 步接触阴影"),
        (AFTER / "street-morning-close.png", (0.22, 0.02, 0.98, 0.64), "5. 早餐街细木作 + 跨海列车涂装 + 桥下浅溪焦散"),
        (AFTER / "night-overview-bloom.png", (0.04, 0.24, 0.78, 0.98), "6. 夜晚 22:00 · 过曝 0.0003% + 灯塔光束 + 礁石夜浪"),
    ]

    for idx, (path, box, label) in enumerate(items):
        r = idx // 3
        c = idx % 3
        x = pad + c * (cw + gap)
        y = hdr_h + r * (lbl_h + ch + gap)
        draw.text((x, y + 4), label, fill=ACCENT, font=font(17, bold=True))
        tile = crop_norm(Image.open(path).convert("RGB"), box, cw, ch)
        canvas.paste(tile, (x, y + lbl_h))
        draw.rectangle([x, y + lbl_h, x + cw, y + lbl_h + ch], outline=BORDER, width=2)

    out = AFTER / "apex-water-and-vehicles-plate.png"
    canvas.save(out, optimize=True)
    print(f"Saved {out} ({canvas.size})")


if __name__ == "__main__":
    build_sxs_plate()
    build_detail_plate()
