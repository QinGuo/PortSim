#!/usr/bin/env python3
"""Generate 6 handcrafted miniature harbor character portraits via Bailian CLI
(qwen-image-3.0-pro) using concept art 02.png as style reference, compress to
160x160 WebP, emit portraits.ts, and build a 3x2 contact sheet for review.
"""
import base64
import concurrent.futures
import io
import json
from pathlib import Path
import subprocess
import sys
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
CONCEPT = ROOT / "docs/concepts/harbor/02.png"
RAW_DIR = ROOT / "art/source/portraits"
REF_DIR = ROOT / ".sxs/portraits/refs"
OUT_SXS = ROOT / ".sxs/portraits"
BAILIAN = "/home/x1-lite/.local/bin/bailian"

RAW_DIR.mkdir(parents=True, exist_ok=True)
REF_DIR.mkdir(parents=True, exist_ok=True)
OUT_SXS.mkdir(parents=True, exist_ok=True)

CHARACTERS = [
    {
        "id": "zhou",
        "name": "老周",
        "role": "码头工人 / 维修员",
        "ref": "ref_zhou.png",
        "prompt": (
            "保留参考图中老周的手工微缩黏土人偶质感与五官特征，构图为居中正面微侧半身胸像头像，头顶留出充足空白避免裁切；"
            "五十岁左右东亚老码头工人，花白短发，眼角温暖笑纹，身穿深藏蓝带银灰反光条的厚实工装夹克，"
            "怀里夹着黄色安全帽、肩背旧棕色皮工具包；背景为柔焦虚化的清晨海港红色龙门吊与金色海面波光，"
            "温暖电影感晨光，绝无任何文字、字母或水印。"
        ),
    },
    {
        "id": "tang",
        "name": "阿棠",
        "role": "早餐铺老板",
        "ref": "ref_tang.png",
        "prompt": (
            "保留参考图中阿棠的手工微缩黏土人偶质感与五官特征，构图为居中正面微侧半身胸像头像，头顶留出充足空白避免裁切；"
            "三十岁左右干练亲切的东亚早餐铺女老板，乌黑盘发插木簪，米白卷袖衬衫配松绿色围裙与棕色皮背带，温暖微笑；"
            "背景为柔焦虚化的竹蒸笼热气、小兔子造型白包子与暖琥珀吊灯，温暖电影感晨光，绝无任何文字、字母或水印。"
        ),
    },
    {
        "id": "lin",
        "name": "林岚",
        "role": "电力工程师",
        "ref": "ref_full.png",
        "prompt": (
            "严格沿用参考图完全一致的手工微缩黏土人偶模型质感、柔和体积光与暖润色彩笔触，"
            "重新绘制一位二十多岁东亚女电力工程师的居中正面微侧半身胸像头像，头顶留出充足空白避免裁切；"
            "利落齐肩黑发半束，身穿藏蓝与深青灰拼接的变电站工装夹克，胸前挂无字工牌，"
            "手里拿着小巧的黄色数字万用表与手电筒，眼神冷静专注而温和；"
            "背景为柔焦虚化的配电室浅青色调度屏与琥珀色指示灯，绝无任何文字、字母或水印。"
        ),
    },
    {
        "id": "xiaoman",
        "name": "小满",
        "role": "老周女儿",
        "ref": "ref_zhou.png",
        "prompt": (
            "严格沿用参考图完全一致的手工微缩黏土人偶模型质感与清晨暖光，"
            "重新绘制一位八九岁东亚小女孩的居中正面微侧半身胸像头像，头顶留出充足空白避免裁切；"
            "齐刘海双马尾黑发，米黄色针织开衫配藏蓝色校服背带裙、背黄色小书包肩带，"
            "双手捧着印有白色小兔子图案的牛皮纸早餐袋和一张淡蓝无字旧渡轮月票，眼神清澈开心；"
            "背景为柔焦虚化的清晨海港步道与微风海面，绝无任何文字、字母或水印。"
        ),
    },
    {
        "id": "tangyi",
        "name": "唐姨",
        "role": "阿棠母亲",
        "ref": "ref_tang.png",
        "prompt": (
            "严格沿用参考图完全一致的手工微缩黏土人偶模型质感与暖琥珀光影，"
            "重新绘制一位六十岁左右慈祥东亚母亲的居中正面微侧半身胸像头像，头顶留出充足空白避免裁切；"
            "花白头发挽成整洁圆发髻，浅米灰棉麻卷袖上衣配松绿色后厨围裙，温暖慈爱微笑，"
            "双手正捏着一只长耳朵小兔子白面团；背景为柔焦虚化的早餐铺木案板、竹蒸笼与袅袅白汽，"
            "绝无任何文字、字母或水印。"
        ),
    },
    {
        "id": "linbo",
        "name": "林伯",
        "role": "林岚父亲",
        "ref": "ref_full.png",
        "prompt": (
            "严格沿用参考图完全一致的手工微缩黏土人偶模型质感与柔和晨光，"
            "重新绘制一位六十岁左右东亚退休老技师的居中正面微侧半身胸像头像，头顶留出充足空白避免裁切；"
            "银灰短发，戴细圆框老花镜，暖棕色针织背心内搭浅蓝衬衫，神情温和沉稳，"
            "手里拿着不锈钢保温杯与对折的白纸单据；背景为柔焦虚化的清晨渡轮木舷窗与海湾波光，"
            "绝无任何文字、字母或水印。"
        ),
    },
]


def prepare_refs() -> None:
    im = Image.open(CONCEPT).convert("RGB")
    w, h = im.size
    # Square crops centered on 阿棠 (left), 老周 (right), and full scene
    side = int(h * 0.72)
    tang_box = (int(w * 0.08), int(h * 0.14), int(w * 0.08) + side, int(h * 0.14) + side)
    zhou_box = (int(w * 0.36), int(h * 0.12), int(w * 0.36) + side, int(h * 0.12) + side)
    full_side = h
    full_left = (w - full_side) // 2
    full_box = (full_left, 0, full_left + full_side, h)

    for name, box in [
        ("ref_tang.png", tang_box),
        ("ref_zhou.png", zhou_box),
        ("ref_full.png", full_box),
    ]:
        crop = im.crop(box).resize((1024, 1024), Image.Resampling.LANCZOS)
        crop.save(REF_DIR / name)
    print(f"Prepared square style refs in {REF_DIR} from {CONCEPT} ({w}x{h})", flush=True)


def find_raw_png(char_id: str) -> Path | None:
    exact = RAW_DIR / f"{char_id}.png"
    if exact.is_file():
        return exact
    cands = sorted(RAW_DIR.glob(f"{char_id}*.png"))
    return cands[0] if cands else None


def generate_one(ch: dict, force: bool = False) -> tuple[str, Path]:
    cid = ch["id"]
    if not force:
        existing = find_raw_png(cid)
        if existing:
            print(f"[SKIP] {cid} ({ch['name']}) exists: {existing.name}", flush=True)
            return cid, existing
    else:
        for old in RAW_DIR.glob(f"{cid}*.png"):
            old.unlink(missing_ok=True)

    ref_path = REF_DIR / ch["ref"]
    cmd_edit = [
        BAILIAN, "image", "edit",
        "--image", str(ref_path),
        "--prompt", ch["prompt"],
        "--model", "qwen-image-3.0-pro",
        "--size", "1024*1024",
        "--watermark", "false",
        "--prompt-extend", "false",
        "--out-dir", str(RAW_DIR),
        "--out-prefix", cid,
        "--quiet",
    ]
    res = subprocess.run(cmd_edit, capture_output=True, text=True, timeout=240)
    out = find_raw_png(cid)
    if res.returncode != 0 or not out:
        print(f"[WARN] edit failed for {cid} (rc={res.returncode}): {(res.stderr or res.stdout)[-300:]}", flush=True)
        # Fallback to image generate with same model
        cmd_gen = [
            BAILIAN, "image", "generate",
            "--prompt", ch["prompt"],
            "--model", "qwen-image-3.0-pro",
            "--size", "1024*1024",
            "--watermark", "false",
            "--prompt-extend", "false",
            "--out-dir", str(RAW_DIR),
            "--out-prefix", cid,
            "--quiet",
        ]
        res2 = subprocess.run(cmd_gen, capture_output=True, text=True, timeout=240)
        out = find_raw_png(cid)
        if res2.returncode != 0 or not out:
            raise RuntimeError(f"Bailian failed for {cid}: {(res2.stderr or res2.stdout)[-400:]}")
    print(f"[OK] generated {cid} ({ch['name']}) -> {out.name} ({out.stat().st_size} B)", flush=True)
    return cid, out


def compress_and_build_assets(results: dict[str, Path]) -> None:
    uris: dict[str, str] = {}
    sizes: dict[str, int] = {}

    cols, rows = 3, 2
    tile = 340
    pad = 16
    sheet = Image.new("RGB", (cols * tile + (cols + 1) * pad, rows * (tile + 28) + (rows + 1) * pad), (242, 236, 222))
    draw = ImageDraw.Draw(sheet)

    for idx, ch in enumerate(CHARACTERS):
        cid = ch["id"]
        src = Image.open(results[cid]).convert("RGB")
        # Slight headroom-friendly square crop
        w, h = src.size
        s = min(w, h)
        left = (w - s) // 2
        top = (h - s) // 2
        sq = src.crop((left, top, left + s, top + s))

        # Contact sheet preview
        prev = sq.resize((tile, tile), Image.Resampling.LANCZOS)
        x = pad + (idx % cols) * (tile + pad)
        y = pad + (idx // cols) * (tile + 28 + pad)
        sheet.paste(prev, (x, y))
        draw.text((x + 4, y + tile + 6), f"{idx+1}. {cid} ({ch['name']})", fill=(33, 55, 77))

        # Runtime 256x256 Retina WebP
        av = sq.resize((256, 256), Image.Resampling.LANCZOS)
        av = av.filter(ImageFilter.UnsharpMask(radius=0.8, percent=45, threshold=2))
        buf = io.BytesIO()
        av.save(buf, format="WEBP", quality=76, method=6)
        raw_bytes = buf.getvalue()
        sizes[cid] = len(raw_bytes)
        uris[cid] = "data:image/webp;base64," + base64.b64encode(raw_bytes).decode("ascii")

    sheet_path = OUT_SXS / "portraits-contact-sheet.png"
    sheet.save(sheet_path)
    total_bytes = sum(sizes.values())
    print(f"Saved contact sheet: {sheet_path} ({sheet.size})", flush=True)
    print(f"WebP 256x256 sizes: {sizes} | total={total_bytes} B ({total_bytes/1024:.1f} KiB)", flush=True)

    # Save JSON summary for scripts
    (OUT_SXS / "portraits-meta.json").write_text(
        json.dumps({"sizes": sizes, "totalBytes": total_bytes}, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    # Write portraits.ts cleanly
    ts = f'''export type PortraitId =
  | "zhou"
  | "tang"
  | "lin"
  | "xiaoman"
  | "tangyi"
  | "linbo";

export const PORTRAITS: Record<PortraitId, string> = {{
  zhou: {json.dumps(uris["zhou"])},
  tang: {json.dumps(uris["tang"])},
  lin: {json.dumps(uris["lin"])},
  xiaoman: {json.dumps(uris["xiaoman"])},
  tangyi: {json.dumps(uris["tangyi"])},
  linbo: {json.dumps(uris["linbo"])},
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
    (ROOT / "portraits.ts").write_text(ts, encoding="utf-8")
    print(f"Wrote {ROOT / 'portraits.ts'} ({(ROOT / 'portraits.ts').stat().st_size} B)", flush=True)


def main() -> int:
    only = set()
    force = "--force" in sys.argv
    for arg in sys.argv[1:]:
        if arg.startswith("--only="):
            only.update(x.strip() for x in arg.split("=", 1)[1].split(",") if x.strip())

    prepare_refs()
    targets = [ch for ch in CHARACTERS if not only or ch["id"] in only]
    results: dict[str, Path] = {}

    # Preserve already-generated others when using --only
    for ch in CHARACTERS:
        if ch["id"] not in {t["id"] for t in targets}:
            ex = find_raw_png(ch["id"])
            if ex:
                results[ch["id"]] = ex

    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
        futs = {pool.submit(generate_one, ch, force and (not only or ch["id"] in only)): ch for ch in targets}
        for fut in concurrent.futures.as_completed(futs):
            cid, p = fut.result()
            results[cid] = p

    if len(results) == len(CHARACTERS):
        compress_and_build_assets(results)
    else:
        print(f"Generated {len(results)}/{len(CHARACTERS)} portraits so far.", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
