#!/usr/bin/env python3
"""Generate 6 offline forensic voice clips via Alibaba Cloud Bailian cosyvoice-v3-flash.

Never reads or prints ~/.bailian/config.json. Normalizes MP3 via ffmpeg for
universal Safari/Chrome playback and writes zero-dependency voices.ts.
"""
import base64
import json
from pathlib import Path
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[2]
RAW_DIR = ROOT / "art" / "source" / "voices"
OUT_TS = ROOT / "voices.ts"
BAILIAN = "/home/x1-lite/.local/bin/bailian"
MODEL = "cosyvoice-v3-flash"

CLIPS = [
    {
        "id": "day8_linlan",
        "speaker": "林岚 · 值班工程师",
        "label": "林岚值班录音",
        "voice": "longanli_v3",
        "fallback": ("longxiaochun_v3", 1.0),
        "rate": 1.0,
        "text": "外城医疗云静默了四十分钟。我在值班表末尾留了空——没有本地独立电网，没人填得出确切的复电时刻。",
    },
    {
        "id": "day11_elder_auth",
        "speaker": "林伯 · 甲街三号楼住户",
        "label": "林伯授权原声",
        "voice": "longlaobo_v3",
        "fallback": ("longtian_v3", 0.88),
        "rate": 0.94,
        "text": "我眼神不好，是请社区语音助手代录的。一楼电梯修妥了，师傅签了单，这条结案是我本人点头的。",
    },
    {
        "id": "day11_bot_withdraw",
        "speaker": "机房语音坐席 #0419",
        "label": "乙街撤单坐席录音",
        "voice": "longyingjing_v3",
        "fallback": ("longyumi_v3", 1.1),
        "rate": 1.12,
        "text": "工单编号乙街零四一九：经系统评估已完成满意度归档，现代住户撤回全部待办申诉，无需人工回访。",
    },
    {
        "id": "day14_keeper",
        "speaker": "老守站人 · 备用站值班室",
        "label": "守站人会签证词",
        "voice": "longtian_v3",
        "fallback": ("longanyun_v3", 0.92),
        "rate": 0.92,
        "text": "暂停通知早到了，可电表足足晚了十一分钟才降载。三家医院没会签完，值班室谁也不敢先拉这把刀闸。",
    },
    {
        "id": "day17_apprentice",
        "speaker": "年轻学徒 · 港湾实训班",
        "label": "学徒实操反馈",
        "voice": "longyingxun_v3",
        "fallback": ("longanyang", 1.0),
        "rate": 1.0,
        "text": "昨晚观影双倍积分正好撞上手动复位课，教室空了一半。真遇到陌生故障跳闸，我还没单独接过线。",
    },
    {
        "id": "day18_oldzhou",
        "speaker": "老周 · 维修栈桥带班师傅",
        "label": "老周栈桥回访",
        "voice": "longanyun_v3",
        "fallback": ("longtian_v3", 0.95),
        "rate": 0.95,
        "text": "图纸和屏幕教不会手感。只要给后生留出不撞补贴的实操班，再难的刀闸，栈桥上也有人接得住。",
    },
]

WELCOME_CLIP = {
    "index": 100,
    "id": "welcome_harbor",
    "speaker": "林岚 · 临湾港值班工程师",
    "label": "临湾港故事背景口述",
    "voice": "longanli_v3",
    "fallback": ("longxiaochun_v3", 1.0),
    "rate": 1.0,
    "text": "这里是临湾港，清晨五点半。二十周后，超级 AI《摇篮协议》将交付全城公投——表决是否交出电网，由机器永久托管人类。外城算力与无人码头已经压境：货运会翻倍，但老周的夜班将被撤掉，阿棠那条亮灯的早餐街也可能熄灭。市长，装满远洋货轮，守住至少三家老店灯火——证明人类依然配得上自己掌舵。",
}

ORAL_CUES = [
    {
        "untilRatio": 0.36,
        "text": "这里是临湾港，清晨五点半。二十周后，超级 AI《摇篮协议》将交付全城公投——表决是否交出电网，由机器永久托管人类。",
    },
    {
        "untilRatio": 0.72,
        "text": "外城算力与无人码头已经压境：货运会翻倍，但老周的夜班将被撤掉，阿棠那条亮灯的早餐街也可能熄灭。",
    },
    {
        "untilRatio": 1.01,
        "text": "市长，装满远洋货轮，守住至少三家老店灯火——证明人类依然配得上自己掌舵。",
    },
]

CAST_CLIPS = [
    {
        "index": 101,
        "id": "cast_zhou",
        "shortName": "老周",
        "speaker": "老周 · 旧港码头工人",
        "label": "老周自述",
        "voice": "longanyun_v3",
        "fallback": ("longtian_v3", 0.95),
        "rate": 0.96,
        "text": "我是老周，在旧港开了半辈子夜班吊机。清晨下班给闺女小满捎只热包子，这一宿的活儿就算踏实了。",
    },
    {
        "index": 102,
        "id": "cast_tang",
        "shortName": "阿棠",
        "speaker": "阿棠 · 南岸早餐铺老板",
        "label": "阿棠自述",
        "voice": "longxiaochun_v3",
        "fallback": ("longyumi_v3", 0.96),
        "rate": 0.98,
        "text": "我是早餐铺的阿棠。五点半第一笼兔子包出屉，只要街上还有人赶早班，我铺子里的灯就一直亮着。",
    },
    {
        "index": 103,
        "id": "cast_lin",
        "shortName": "林岚",
        "speaker": "林岚 · 东堤电力工程师",
        "label": "林岚自述",
        "voice": "longanli_v3",
        "fallback": ("longxiaochun_v3", 1.0),
        "rate": 1.0,
        "text": "我是电力工程师林岚。算力站、医院和老街连在同一张电网上，每逢热浪台风，我都会替你盯着负荷表。",
    },
]

VOTE_CLIPS = [
    {
        "index": 104,
        "id": "vote_oldzhou",
        "shortTitle": "老周发问",
        "speaker": "老周 · 三十年夜班港工",
        "label": "老周公投发问",
        "voice": "longanyun_v3",
        "fallback": ("longtian_v3", 0.95),
        "rate": 0.95,
        "text": "我替这座城上了三十年夜班。现在我想休息，你为什么不许？",
    },
    {
        "index": 105,
        "id": "vote_passenger",
        "shortTitle": "乘客追问",
        "speaker": "早班渡轮常客 · 留守市民",
        "label": "渡轮乘客追问",
        "voice": "longyumi_v3",
        "fallback": ("longxiaochun_v3", 0.96),
        "rate": 0.96,
        "text": "我投了反对票。明天早上，渡轮还开吗？",
    },
]

ACT_CLIPS = [
    {
        "index": 106,
        "id": "act2_week7",
        "shortTitle": "第二幕幕间旁白",
        "speaker": "林岚 · 临湾港值班工程师",
        "label": "第二幕幕间旁白",
        "voice": "longanli_v3",
        "fallback": ("longxiaochun_v3", 0.98),
        "rate": 0.98,
        "text": "第一轮风暴过去了，但外城公共云与自动代理已经渗入医院和听证会。市长，从第七周起，守住本地电网与退出权，才守得住拉闸的手。",
    },
    {
        "index": 107,
        "id": "act3_week14",
        "shortTitle": "第三幕终局旁白",
        "speaker": "林岚 · 临湾港值班工程师",
        "label": "第三幕终局旁白",
        "voice": "longanli_v3",
        "fallback": ("longxiaochun_v3", 0.98),
        "rate": 0.98,
        "text": "距离《摇篮协议》公投只剩最后七周。停机刀闸即将实测，双独立电网与退出法典，将决定终局日临湾市还有没有底气留在人间。",
    },
]


def synthesize(clip: dict, raw_path: Path) -> str:
    attempts = [(clip["voice"], clip["rate"]), clip["fallback"]]
    last_err = ""
    for voice, rate in attempts:
        cmd = [
            BAILIAN,
            "speech",
            "synthesize",
            "--model",
            MODEL,
            "--voice",
            voice,
            "--rate",
            str(rate),
            "--format",
            "mp3",
            "--sample-rate",
            "24000",
            "--text",
            clip["text"],
            "--out",
            str(raw_path),
            "--quiet",
        ]
        res = subprocess.run(cmd, capture_output=True, text=True, timeout=60)
        if res.returncode == 0 and raw_path.is_file() and raw_path.stat().st_size > 1000:
            print(f"[TTS OK] {clip['id']} voice={voice} rate={rate} raw={raw_path.stat().st_size} B")
            return voice
        last_err = (res.stderr or res.stdout or "")[-400:]
        print(f"[TTS RETRY] {clip['id']} voice={voice} failed: {last_err.strip()}", file=sys.stderr)
    raise RuntimeError(f"TTS failed for {clip['id']}: {last_err}")


def normalize(raw_path: Path, out_path: Path, bitrate: str) -> tuple[float, float]:
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-loglevel",
            "error",
            "-i",
            str(raw_path),
            "-af",
            "silenceremove=start_periods=1:start_threshold=-42dB:stop_periods=-1:stop_duration=0.35:stop_threshold=-42dB",
            "-ac",
            "1",
            "-ar",
            "24000",
            "-codec:a",
            "libmp3lame",
            "-b:a",
            bitrate,
            "-write_xing",
            "0",
            "-id3v2_version",
            "0",
            str(out_path),
        ],
        check=True,
    )
    dur_s = float(
        subprocess.check_output(
            [
                "ffprobe",
                "-v",
                "error",
                "-show_entries",
                "format=duration",
                "-of",
                "default=noprint_wrappers=1:nokey=1",
                str(out_path),
            ],
            text=True,
        ).strip()
    )
    vol_res = subprocess.run(
        ["ffmpeg", "-i", str(out_path), "-af", "volumedetect", "-f", "null", "-"],
        capture_output=True,
        text=True,
    )
    m = re.search(r"max_volume:\s*([-\d.]+)\s*dB", vol_res.stderr or "")
    max_db = float(m.group(1)) if m else -99.0
    if dur_s < 2.5 or max_db <= -18.0:
        raise RuntimeError(f"Audio QA failed for {out_path.name}: dur={dur_s:.2f}s, max_db={max_db}")
    return dur_s, max_db


def main() -> None:
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    used_voices = []
    for clip in CLIPS:
        raw_path = RAW_DIR / f"{clip['id']}_raw.mp3"
        if raw_path.is_file() and raw_path.stat().st_size > 1000:
            print(f"[CACHE] {clip['id']} raw={raw_path.stat().st_size} B")
            used_voices.append(clip["voice"])
        else:
            used_voices.append(synthesize(clip, raw_path))

    bitrate = "20k"
    results = []
    for br in ("20k",):
        bitrate = br
        results = []
        total_b64 = 0
        for idx, clip in enumerate(CLIPS):
            raw_path = RAW_DIR / f"{clip['id']}_raw.mp3"
            out_path = RAW_DIR / f"{clip['id']}.mp3"
            dur_s, max_db = normalize(raw_path, out_path, br)
            raw_bytes = out_path.read_bytes()
            b64 = base64.b64encode(raw_bytes).decode("ascii")
            uri = f"data:audio/mpeg;base64,{b64}"
            total_b64 += len(uri)
            results.append(
                {
                    "index": idx,
                    "id": clip["id"],
                    "speaker": clip["speaker"],
                    "label": clip["label"],
                    "transcript": clip["text"],
                    "model": MODEL,
                    "voice": used_voices[idx],
                    "durationSec": round(dur_s, 1),
                    "maxDb": max_db,
                    "rawBytes": len(raw_bytes),
                    "dataUri": uri,
                }
            )
        print(f"[NORMALIZE] bitrate={bitrate} total_b64={total_b64} chars")
        if total_b64 <= 126000:
            break

    w_raw = RAW_DIR / f"{WELCOME_CLIP['id']}_raw.mp3"
    w_txt = RAW_DIR / f"{WELCOME_CLIP['id']}_raw.txt"
    w_text_clean = WELCOME_CLIP["text"].strip()
    w_cache_valid = (
        w_raw.is_file()
        and w_raw.stat().st_size > 1000
        and w_txt.is_file()
        and w_txt.read_text(encoding="utf-8").strip() == w_text_clean
    )
    if w_cache_valid:
        print(f"[CACHE] {WELCOME_CLIP['id']} raw={w_raw.stat().st_size} B")
        w_voice = WELCOME_CLIP["voice"]
    else:
        w_voice = synthesize(WELCOME_CLIP, w_raw)
        w_txt.write_text(w_text_clean, encoding="utf-8")

    w_out = RAW_DIR / f"{WELCOME_CLIP['id']}.mp3"
    w_result = None
    for w_br in ("20k", "18k", "16k"):
        w_dur, w_db = normalize(w_raw, w_out, w_br)
        w_bytes = w_out.read_bytes()
        w_uri = f"data:audio/mpeg;base64,{base64.b64encode(w_bytes).decode('ascii')}"
        print(f"[NORMALIZE WELCOME] bitrate={w_br} dur={w_dur:.2f}s uri_len={len(w_uri)} chars")
        w_result = {
            "index": WELCOME_CLIP["index"],
            "id": WELCOME_CLIP["id"],
            "speaker": WELCOME_CLIP["speaker"],
            "label": WELCOME_CLIP["label"],
            "transcript": WELCOME_CLIP["text"],
            "model": MODEL,
            "voice": w_voice,
            "durationSec": round(w_dur, 1),
            "maxDb": w_db,
            "rawBytes": len(w_bytes),
            "bitrate": w_br,
            "dataUri": w_uri,
        }
        if len(w_uri) <= 80000:
            break

    cast_results = []
    for c_clip in CAST_CLIPS:
        c_raw = RAW_DIR / f"{c_clip['id']}_raw.mp3"
        if c_raw.is_file() and c_raw.stat().st_size > 1000:
            print(f"[CACHE] {c_clip['id']} raw={c_raw.stat().st_size} B")
            c_voice = c_clip["voice"]
        else:
            c_voice = synthesize(c_clip, c_raw)
        c_out = RAW_DIR / f"{c_clip['id']}.mp3"
        c_res = None
        for c_br in ("20k", "18k"):
            c_dur, c_db = normalize(c_raw, c_out, c_br)
            c_bytes = c_out.read_bytes()
            c_uri = f"data:audio/mpeg;base64,{base64.b64encode(c_bytes).decode('ascii')}"
            print(f"[NORMALIZE CAST] {c_clip['id']} bitrate={c_br} dur={c_dur:.2f}s uri_len={len(c_uri)} chars")
            c_res = {
                "index": c_clip["index"],
                "id": c_clip["id"],
                "shortName": c_clip["shortName"],
                "speaker": c_clip["speaker"],
                "label": c_clip["label"],
                "transcript": c_clip["text"],
                "model": MODEL,
                "voice": c_voice,
                "durationSec": round(c_dur, 1),
                "maxDb": c_db,
                "rawBytes": len(c_bytes),
                "bitrate": c_br,
                "dataUri": c_uri,
            }
            if len(c_uri) <= 28000:
                break
        cast_results.append(c_res)

    vote_results = []
    for v_clip in VOTE_CLIPS:
        v_raw = RAW_DIR / f"{v_clip['id']}_raw.mp3"
        v_txt = RAW_DIR / f"{v_clip['id']}_raw.txt"
        v_text_clean = v_clip["text"].strip()
        v_cache_valid = (
            v_raw.is_file()
            and v_raw.stat().st_size > 1000
            and v_txt.is_file()
            and v_txt.read_text(encoding="utf-8").strip() == v_text_clean
        )
        if v_cache_valid:
            print(f"[CACHE] {v_clip['id']} raw={v_raw.stat().st_size} B")
            v_voice = v_clip["voice"]
        else:
            v_voice = synthesize(v_clip, v_raw)
            v_txt.write_text(v_text_clean, encoding="utf-8")
        v_out = RAW_DIR / f"{v_clip['id']}.mp3"
        v_dur, v_db = normalize(v_raw, v_out, "20k")
        v_bytes = v_out.read_bytes()
        v_uri = f"data:audio/mpeg;base64,{base64.b64encode(v_bytes).decode('ascii')}"
        print(f"[NORMALIZE VOTE] {v_clip['id']} dur={v_dur:.2f}s maxDb={v_db} uri_len={len(v_uri)} chars")
        vote_results.append(
            {
                "index": v_clip["index"],
                "id": v_clip["id"],
                "shortTitle": v_clip["shortTitle"],
                "speaker": v_clip["speaker"],
                "label": v_clip["label"],
                "transcript": v_clip["text"],
                "model": MODEL,
                "voice": v_voice,
                "durationSec": round(v_dur, 1),
                "maxDb": v_db,
                "rawBytes": len(v_bytes),
                "bitrate": "20k",
                "dataUri": v_uri,
            }
        )

    act_results = []
    for a_clip in ACT_CLIPS:
        a_raw = RAW_DIR / f"{a_clip['id']}_raw.mp3"
        a_txt = RAW_DIR / f"{a_clip['id']}_raw.txt"
        a_text_clean = a_clip["text"].strip()
        a_cache_valid = (
            a_raw.is_file()
            and a_raw.stat().st_size > 1000
            and a_txt.is_file()
            and a_txt.read_text(encoding="utf-8").strip() == a_text_clean
        )
        if a_cache_valid:
            print(f"[CACHE] {a_clip['id']} raw={a_raw.stat().st_size} B")
            a_voice = a_clip["voice"]
        else:
            a_voice = synthesize(a_clip, a_raw)
            a_txt.write_text(a_text_clean, encoding="utf-8")
        a_out = RAW_DIR / f"{a_clip['id']}.mp3"
        a_dur, a_db = normalize(a_raw, a_out, "20k")
        a_bytes = a_out.read_bytes()
        a_uri = f"data:audio/mpeg;base64,{base64.b64encode(a_bytes).decode('ascii')}"
        print(f"[NORMALIZE ACT] {a_clip['id']} dur={a_dur:.2f}s maxDb={a_db} uri_len={len(a_uri)} chars")
        act_results.append(
            {
                "index": a_clip["index"],
                "id": a_clip["id"],
                "shortTitle": a_clip["shortTitle"],
                "speaker": a_clip["speaker"],
                "label": a_clip["label"],
                "transcript": a_clip["text"],
                "model": MODEL,
                "voice": a_voice,
                "durationSec": round(a_dur, 1),
                "maxDb": a_db,
                "rawBytes": len(a_bytes),
                "bitrate": "20k",
                "dataUri": a_uri,
            }
        )

    lines = [
        "export interface VoiceClip {",
        "  index: number;",
        "  id: string;",
        "  speaker: string;",
        "  label: string;",
        "  transcript: string;",
        "  model: string;",
        "  voice: string;",
        "  durationSec: number;",
        "  dataUri: string;",
        "}",
        "",
        "export const VOICE_CLIPS: readonly VoiceClip[] = [",
    ]
    for r in results:
        lines.append("  {")
        lines.append(f"    index: {r['index']},")
        lines.append(f"    id: {json.dumps(r['id'], ensure_ascii=False)},")
        lines.append(f"    speaker: {json.dumps(r['speaker'], ensure_ascii=False)},")
        lines.append(f"    label: {json.dumps(r['label'], ensure_ascii=False)},")
        lines.append(f"    transcript: {json.dumps(r['transcript'], ensure_ascii=False)},")
        lines.append(f"    model: {json.dumps(r['model'], ensure_ascii=False)},")
        lines.append(f"    voice: {json.dumps(r['voice'], ensure_ascii=False)},")
        lines.append(f"    durationSec: {r['durationSec']},")
        lines.append(f"    dataUri: {json.dumps(r['dataUri'])},")
        lines.append("  },")
    lines.extend(
        [
            "];",
            "",
            "export function renderVoiceButton(index: number, activeVoiceId = -1): string {",
            "  const clip = VOICE_CLIPS[index];",
            '  if (!clip) return "";',
            "  const active = activeVoiceId === index;",
            '  const stateText = active ? "⏹ 停止原声" : "▶ 试听原声";',
            '  return `<button data-cmd="playVoice${index}" class="voice-chip${active ? " dark" : ""}">${stateText} · ${clip.label}（${clip.durationSec.toFixed(1)}s）</button>`;',
            "}",
            "",
            f"export const WELCOME_VOICE_ID = {w_result['index']};",
            "",
            "export const WELCOME_VOICE_CLIP: VoiceClip = {",
            f"  index: {w_result['index']},",
            f"  id: {json.dumps(w_result['id'], ensure_ascii=False)},",
            f"  speaker: {json.dumps(w_result['speaker'], ensure_ascii=False)},",
            f"  label: {json.dumps(w_result['label'], ensure_ascii=False)},",
            f"  transcript: {json.dumps(w_result['transcript'], ensure_ascii=False)},",
            f"  model: {json.dumps(w_result['model'], ensure_ascii=False)},",
            f"  voice: {json.dumps(w_result['voice'], ensure_ascii=False)},",
            f"  durationSec: {w_result['durationSec']},",
            f"  dataUri: {json.dumps(w_result['dataUri'])},",
            "};",
            "",
            "export interface OralStoryCue {",
            "  untilRatio: number;",
            "  text: string;",
            "}",
            "",
            "export const ORAL_STORY_CUES: readonly OralStoryCue[] = [",
            *[
                f"  {{ untilRatio: {cue['untilRatio']}, text: {json.dumps(cue['text'], ensure_ascii=False)} }},"
                for cue in ORAL_CUES
            ],
            "];",
            "",
            "export function oralStoryCueAt(ratio = 0): string {",
            "  const r = Math.max(0, Math.min(1, ratio));",
            "  for (const cue of ORAL_STORY_CUES) {",
            "    if (r <= cue.untilRatio) return cue.text;",
            "  }",
            '  return ORAL_STORY_CUES[ORAL_STORY_CUES.length - 1]?.text ?? "";',
            "}",
            "",
            "export function syncOralStoryDom(ratio = 0): void {",
            '  if (typeof document === "undefined") return;',
            "  const cue = oralStoryCueAt(ratio);",
            '  const pct = Math.round(Math.max(4, Math.min(100, ratio * 100))) + "%";',
            '  for (const el of document.querySelectorAll<HTMLElement>("[data-oral-sub]")) {',
            "    if (el.textContent !== cue) el.textContent = cue;",
            "  }",
            '  for (const bar of document.querySelectorAll<HTMLElement>("[data-oral-bar]")) {',
            "    bar.style.width = pct;",
            "  }",
            "}",
            "",
            'export function renderWelcomeVoiceButton(',
            '  attr: "id" | "cmd" = "cmd",',
            "  activeVoiceId = -1,",
            "): string {",
            "  const active = activeVoiceId === WELCOME_VOICE_ID;",
            '  const stateText = active ? "⏹ 停止背景口述" : "🔊 听林岚口述故事背景";',
            '  return `<button type="button" data-${attr}="playWelcome" class="voice-chip${active ? " dark" : ""}">${stateText}（${WELCOME_VOICE_CLIP.durationSec.toFixed(1)}s）</button>`;',
            "}",
            "",
            f"export const CAST_VOICE_BASE_ID = {cast_results[0]['index']};",
            "",
            "export const CAST_VOICE_CLIPS: readonly VoiceClip[] = [",
        ]
    )
    for cr in cast_results:
        lines.append("  {")
        lines.append(f"    index: {cr['index']},")
        lines.append(f"    id: {json.dumps(cr['id'], ensure_ascii=False)},")
        lines.append(f"    speaker: {json.dumps(cr['speaker'], ensure_ascii=False)},")
        lines.append(f"    label: {json.dumps(cr['label'], ensure_ascii=False)},")
        lines.append(f"    transcript: {json.dumps(cr['transcript'], ensure_ascii=False)},")
        lines.append(f"    model: {json.dumps(cr['model'], ensure_ascii=False)},")
        lines.append(f"    voice: {json.dumps(cr['voice'], ensure_ascii=False)},")
        lines.append(f"    durationSec: {cr['durationSec']},")
        lines.append(f"    dataUri: {json.dumps(cr['dataUri'])},")
        lines.append("  },")
    lines.extend(
        [
            "];",
            "",
            'const CAST_SHORT_NAMES = ["老周", "阿棠", "林岚"] as const;',
            "",
            "export function renderCastVoiceButton(",
            "  castIndex: number,",
            '  attr: "id" | "cmd" = "cmd",',
            "  activeVoiceId = -1,",
            "): string {",
            "  const clip = CAST_VOICE_CLIPS[castIndex];",
            '  if (!clip) return "";',
            "  const active = activeVoiceId === clip.index;",
            "  const who = CAST_SHORT_NAMES[castIndex] ?? clip.label;",
            "  const stateText = active ? `⏹ 停止${who}自述` : `▶ 听${who}自述`;",
            "  return `<button type=\"button\" data-${attr}=\"playCast${castIndex}\" class=\"voice-chip voice-chip-sm${active ? \" dark\" : \"\"}\">${stateText}（${clip.durationSec.toFixed(1)}s）</button>`;",
            "}",
            "",
            f"export const VOTE_VOICE_BASE_ID = {vote_results[0]['index']};",
            "",
            "export const VOTE_VOICE_CLIPS: readonly VoiceClip[] = [",
        ]
    )
    for vr in vote_results:
        lines.append("  {")
        lines.append(f"    index: {vr['index']},")
        lines.append(f"    id: {json.dumps(vr['id'], ensure_ascii=False)},")
        lines.append(f"    speaker: {json.dumps(vr['speaker'], ensure_ascii=False)},")
        lines.append(f"    label: {json.dumps(vr['label'], ensure_ascii=False)},")
        lines.append(f"    transcript: {json.dumps(vr['transcript'], ensure_ascii=False)},")
        lines.append(f"    model: {json.dumps(vr['model'], ensure_ascii=False)},")
        lines.append(f"    voice: {json.dumps(vr['voice'], ensure_ascii=False)},")
        lines.append(f"    durationSec: {vr['durationSec']},")
        lines.append(f"    dataUri: {json.dumps(vr['dataUri'])},")
        lines.append("  },")
    lines.extend(
        [
            "];",
            "",
            'const VOTE_SHORT_LABELS = ["老周发问", "乘客追问"] as const;',
            "",
            "export function renderVoteVoiceButton(",
            "  voteIndex: number,",
            "  activeVoiceId = -1,",
            "): string {",
            "  const clip = VOTE_VOICE_CLIPS[voteIndex];",
            '  if (!clip) return "";',
            "  const active = activeVoiceId === clip.index;",
            "  const tag = VOTE_SHORT_LABELS[voteIndex] ?? clip.label;",
            "  const stateText = active ? `⏹ 停止${tag}` : `▶ 听${tag}`;",
            '  return `<button type="button" data-cmd="playVote${voteIndex}" class="voice-chip voice-chip-sm${active ? " dark" : ""}">${stateText}（${clip.durationSec.toFixed(1)}s）</button>`;',
            "}",
            "",
            f"export const ACT_VOICE_BASE_ID = {act_results[0]['index']};",
            "",
            "export const ACT_VOICE_CLIPS: readonly VoiceClip[] = [",
        ]
    )
    for ar in act_results:
        lines.append("  {")
        lines.append(f"    index: {ar['index']},")
        lines.append(f"    id: {json.dumps(ar['id'], ensure_ascii=False)},")
        lines.append(f"    speaker: {json.dumps(ar['speaker'], ensure_ascii=False)},")
        lines.append(f"    label: {json.dumps(ar['label'], ensure_ascii=False)},")
        lines.append(f"    transcript: {json.dumps(ar['transcript'], ensure_ascii=False)},")
        lines.append(f"    model: {json.dumps(ar['model'], ensure_ascii=False)},")
        lines.append(f"    voice: {json.dumps(ar['voice'], ensure_ascii=False)},")
        lines.append(f"    durationSec: {ar['durationSec']},")
        lines.append(f"    dataUri: {json.dumps(ar['dataUri'])},")
        lines.append("  },")
    lines.extend(
        [
            "];",
            "",
            'const ACT_SHORT_LABELS = ["第二幕幕间旁白", "第三幕终局旁白"] as const;',
            "",
            "export function renderActVoiceButton(",
            "  actIndex: number,",
            "  activeVoiceId = -1,",
            "): string {",
            "  const clip = ACT_VOICE_CLIPS[actIndex];",
            '  if (!clip) return "";',
            "  const active = activeVoiceId === clip.index;",
            "  const tag = ACT_SHORT_LABELS[actIndex] ?? clip.label;",
            "  const stateText = active ? `⏹ 停止${tag}` : `▶ 听${tag}`;",
            '  return `<button type="button" data-cmd="playAct${actIndex}" class="voice-chip voice-chip-sm act-voice-chip${active ? " dark" : ""}">${stateText}（${clip.durationSec.toFixed(1)}s）</button>`;',
            "}",
            "",
        ]
    )
    OUT_TS.write_text("\n".join(lines), encoding="utf-8")
    summary = [
        {"id": r["id"], "voice": r["voice"], "dur": r["durationSec"], "maxDb": r["maxDb"], "bytes": r["rawBytes"]}
        for r in results
    ]
    cast_summary = [
        {"id": cr["id"], "voice": cr["voice"], "bitrate": cr["bitrate"], "dur": cr["durationSec"], "maxDb": cr["maxDb"], "bytes": cr["rawBytes"], "uriLen": len(cr["dataUri"])}
        for cr in cast_results
    ]
    vote_summary = [
        {"id": vr["id"], "voice": vr["voice"], "bitrate": vr["bitrate"], "dur": vr["durationSec"], "maxDb": vr["maxDb"], "bytes": vr["rawBytes"], "uriLen": len(vr["dataUri"])}
        for vr in vote_results
    ]
    act_summary = [
        {"id": ar["id"], "voice": ar["voice"], "bitrate": ar["bitrate"], "dur": ar["durationSec"], "maxDb": ar["maxDb"], "bytes": ar["rawBytes"], "uriLen": len(ar["dataUri"])}
        for ar in act_results
    ]
    print(
        json.dumps(
            {
                "model": MODEL,
                "bitrate": bitrate,
                "clips": summary,
                "welcome": {
                    "id": w_result["id"],
                    "voice": w_result["voice"],
                    "bitrate": w_result["bitrate"],
                    "dur": w_result["durationSec"],
                    "maxDb": w_result["maxDb"],
                    "bytes": w_result["rawBytes"],
                    "uriLen": len(w_result["dataUri"]),
                },
                "cast": cast_summary,
                "vote": vote_summary,
                "act": act_summary,
                "tsBytes": OUT_TS.stat().st_size,
            },
            ensure_ascii=False,
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
