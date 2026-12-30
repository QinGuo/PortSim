#!/usr/bin/env python3
"""Generate 58 offline Simplified Chinese character voice clips via local Qwen3-TTS-12Hz-1.7B-VoiceDesign.

Outputs:
  - art/runtime/voices/<id>.mp3    (24 kHz mono HQ external voice pack: 96k core / 64k dialogue)
  - art/source/voices/<id>_20k.mp3 (24 kHz mono 20 kbps inline fallback; gitignored)
  - voices.ts                      (metadata, audioUrl, 20 kbps dataUri, UI helpers & subtitles)

All paths are resolved relative to the repo root or Path.home() / environment variables;
no personal usernames or machine-specific home paths are embedded.
"""
from __future__ import annotations

import argparse
import base64
import json
import os
import re
import subprocess
import tempfile
import time
from pathlib import Path

os.environ.setdefault("HF_HUB_OFFLINE", "1")
os.environ.setdefault("TRANSFORMERS_OFFLINE", "1")

ROOT = Path(__file__).resolve().parents[2]
RAW_DIR = ROOT / "art" / "source" / "voices"
AUDITION_RAW_DIR = ROOT / ".local" / "voice-audition" / "raw"
RUNTIME_VOICES_DIR = ROOT / "art" / "runtime" / "voices"
OUT_TS = ROOT / "voices.ts"

MODEL_ID = "qwen3-tts-voicedesign"
TARGET_RMS = 0.095
PEAK_LIMIT = 0.92
SILENCE_FILTER = (
    "silenceremove=start_periods=1:start_threshold=-42dB:"
    "stop_periods=-1:stop_duration=0.35:stop_threshold=-42dB"
)

# Role voice design prompts (consistent across all lines per character)
LINLAN_INSTRUCT = (
    "三十二岁海港电力女总工程师，自然沉稳的青年女性中音胸腔真声，冷静干练、"
    "吐字清晰克制，带着深夜值班室的专业定力，音调适中偏低，绝不甜腻发嗲。"
)
OLDZHOU_INSTRUCT = (
    "五十四岁海港码头老吊机工头，嗓音浑厚粗粝、低沉微沙哑，带着三十年海风夜班"
    "磨出的厚实胸腔共鸣与老手艺人的实在骨气，语速舒缓沉稳。"
)
CRADLE_INSTRUCT = (
    "未来城市超级人工智能《摇篮》的系统托管女声，音色极度纯净平滑、温柔礼貌却"
    "毫无人类情绪起伏，语速均匀精准，带着冰冷悲悯的非人机器疏离感。"
)
CRADLE_WARN_INSTRUCT = (
    "未来城市超级人工智能《摇篮》的系统托管女声，音色极度纯净平滑、低沉克制、"
    "温柔礼貌却毫无人类情绪起伏，语速均匀平缓，即使陈述断电风险也保持绝对零波澜的"
    "非人机器疏离感，音调偏低平稳，绝不尖锐激昂。"
)
AHTANG_INSTRUCT = (
    "二十九岁海港南岸早餐铺年轻女店主，温暖爽利、亲切接地气的青年女性中音真声，"
    "带着清晨五点半掀开蒸笼的烟火气与踏实韧劲，自然平实，绝不甜腻发嗲或播音腔。"
)
ELDER_LIN_INSTRUCT = (
    "七十二岁海港老街三号楼退休老年男住户，嗓音温和苍老、略带岁月沙哑与老人气息，"
    "语速缓慢诚恳、吐字清楚，带着老街坊朴实认真的语气。"
)
KEEPER_INSTRUCT = (
    "五十八岁海港备用变电站老值班员，嗓音低沉干涩、谨慎凝重的中老年男性中低音，"
    "带着深夜机房压低声音据实作证的克制与稳重。"
)
APPRENTICE_INSTRUCT = (
    "二十一岁港湾机电实训班年轻男学徒，嗓音清朗质朴、干净自然的青年男中音，"
    "带着一丝没单独接过线的坦诚与虚心。"
)
PASSENGER_INSTRUCT = (
    "三十六岁海港早班渡轮通勤女市民，平实克制、略带清晨赶船疲惫与切身关切的"
    "自然成年女中音真声，语速舒缓克制，在句号后留出自然停顿。"
)
XIAOMAN_ADULT_INSTRUCT = (
    "二十六岁重返故乡海港的年轻女性，嗓音清澈温和、略带多年未归的怀念与踏实感，"
    "自然真声女中音，语速舒缓平实，绝不甜腻发嗲或播音腔。"
)
XIAOMAN_YOUTH_INSTRUCT = (
    "十九岁海港大学青年创客女孩，清亮利落、略带青春锋芒与坦率热情的自然青年女声，"
    "吐字干脆有朝气，绝不甜腻发嗲或播音腔。"
)
CHEN_BOSS_INSTRUCT = (
    "四十八岁本土船厂东家，沉稳爽朗、语速干脆有力、带着务实港口实业家气场的"
    "成年男中音，厚实清楚。"
)
TANGYI_INSTRUCT = (
    "六十二岁海港老街慈祥务实的阿婆，温和宽厚、略带岁月中低音韵味与操心街坊邻里"
    "的自然家常语气，语速舒缓亲切。"
)

# ---------------------------------------------------------------------------
# 1. Core 19 master clips (0..5, 100..112) — preserved from cached auditioned WAVs
# ---------------------------------------------------------------------------
CLIPS = [
    {
        "group": "forensic",
        "index": 0,
        "id": "day8_linlan",
        "speaker": "林岚 · 值班工程师",
        "label": "林岚值班录音",
        "voice": "linlan_vd_v1",
        "instruct": LINLAN_INSTRUCT,
        "audition_wav": "linlan_qwen3.wav",
        "seed": 37,
        "f0_min": 168.0,
        "f0_max": 216.0,
        "f0_target": 190.0,
        "pct250_max": 0.20,
        "min_mp3_dur": 5.0,
        "max_mp3_dur": 16.0,
        "max_tries": 3,
        "text": "外城医疗云静默了四十分钟。我在值班表末尾留了空——没有本地独立电网，没人填得出确切的复电时刻。",
    },
    {
        "group": "forensic",
        "index": 1,
        "id": "day11_elder_auth",
        "speaker": "林伯 · 甲街三号楼住户",
        "label": "林伯授权原声",
        "voice": "elder_lin_vd_v1",
        "instruct": ELDER_LIN_INSTRUCT,
        "seed": 71,
        "f0_min": 88.0,
        "f0_max": 155.0,
        "f0_target": 118.0,
        "pct250_max": 1.0,
        "min_mp3_dur": 6.0,
        "max_mp3_dur": 18.0,
        "max_tries": 3,
        "text": "我眼神不好，是请社区语音助手代录的。一楼电梯修妥了，师傅签了单，这条结案是我本人点头的。",
    },
    {
        "group": "forensic",
        "index": 2,
        "id": "day11_bot_withdraw",
        "speaker": "机房语音坐席 #0419",
        "label": "乙街撤单坐席录音",
        "voice": "cradle_ai_vd_v1",
        "instruct": CRADLE_INSTRUCT,
        "audition_wav": "cradle_ai_qwen3.wav",
        "seed": 47,
        "f0_min": 165.0,
        "f0_max": 220.0,
        "f0_target": 188.0,
        "pct250_max": 0.20,
        "min_mp3_dur": 5.0,
        "max_mp3_dur": 16.0,
        "max_tries": 3,
        "text": "工单编号乙街零四一九：经系统评估已完成满意度归档，现代住户撤回全部待办申诉，无需人工回访。",
    },
    {
        "group": "forensic",
        "index": 3,
        "id": "day14_keeper",
        "speaker": "老守站人 · 备用站值班室",
        "label": "守站人会签证词",
        "voice": "station_keeper_vd_v1",
        "instruct": KEEPER_INSTRUCT,
        "seed": 73,
        "f0_min": 85.0,
        "f0_max": 150.0,
        "f0_target": 112.0,
        "pct250_max": 1.0,
        "min_mp3_dur": 6.0,
        "max_mp3_dur": 18.0,
        "max_tries": 3,
        "text": "暂停通知早到了，可电表足足晚了十一分钟才降载。三家医院没会签完，值班室谁也不敢先拉这把刀闸。",
    },
    {
        "group": "forensic",
        "index": 4,
        "id": "day17_apprentice",
        "speaker": "年轻学徒 · 港湾实训班",
        "label": "学徒实操反馈",
        "voice": "apprentice_vd_v1",
        "instruct": APPRENTICE_INSTRUCT,
        "seed": 79,
        "f0_min": 112.0,
        "f0_max": 178.0,
        "f0_target": 138.0,
        "pct250_max": 1.0,
        "min_mp3_dur": 5.5,
        "max_mp3_dur": 17.0,
        "max_tries": 3,
        "text": "昨晚观影双倍积分正好撞上手动复位课，教室空了一半。真遇到陌生故障跳闸，我还没单独接过线。",
    },
    {
        "group": "forensic",
        "index": 5,
        "id": "day18_oldzhou",
        "speaker": "老周 · 维修栈桥带班师傅",
        "label": "老周栈桥回访",
        "voice": "oldzhou_vd_v1",
        "instruct": OLDZHOU_INSTRUCT,
        "audition_wav": "oldzhou_qwen3.wav",
        "seed": 23,
        "f0_min": 80.0,
        "f0_max": 132.0,
        "f0_target": 100.0,
        "pct250_max": 1.0,
        "min_mp3_dur": 5.5,
        "max_mp3_dur": 17.0,
        "max_tries": 3,
        "text": "图纸和屏幕教不会手感。只要给后生留出不撞补贴的实操班，再难的刀闸，栈桥上也有人接得住。",
    },
]

WELCOME_CLIP = {
    "group": "welcome",
    "index": 100,
    "id": "welcome_harbor",
    "speaker": "林岚 · 临湾港值班工程师",
    "label": "临湾港故事背景口述",
    "voice": "linlan_vd_v1",
    "instruct": LINLAN_INSTRUCT,
    "seed": 41,
    "f0_min": 168.0,
    "f0_max": 216.0,
    "f0_target": 190.0,
    "pct250_max": 0.20,
    "min_mp3_dur": 18.5,
    "max_mp3_dur": 35.0,
    "max_tries": 4,
    "text": "这里是临湾港，清晨五点半。二十周后，超级 AI《摇篮协议》将交付全城公投——表决是否交出电网，由机器永久托管人类。外城算力与无人码头已经压境：货运会翻倍，但老周的夜班将被撤掉，阿棠那条亮灯的早餐街也可能熄灭。市长，装满远洋货轮，守住至少三家老店灯火——证明人类依然配得上自己掌舵。",
}

ORAL_CUE_TEXTS = [
    "这里是临湾港，清晨五点半。二十周后，超级 AI《摇篮协议》将交付全城公投——表决是否交出电网，由机器永久托管人类。",
    "外城算力与无人码头已经压境：货运会翻倍，但老周的夜班将被撤掉，阿棠那条亮灯的早餐街也可能熄灭。",
    "市长，装满远洋货轮，守住至少三家老店灯火——证明人类依然配得上自己掌舵。",
]

CAST_CLIPS = [
    {
        "group": "cast",
        "index": 101,
        "id": "cast_zhou",
        "shortName": "老周",
        "speaker": "老周 · 旧港码头工人",
        "label": "老周自述",
        "voice": "oldzhou_vd_v1",
        "instruct": OLDZHOU_INSTRUCT,
        "audition_wav": "oldzhou_anchor.wav",
        "seed": 19,
        "f0_min": 80.0,
        "f0_max": 132.0,
        "f0_target": 100.0,
        "pct250_max": 1.0,
        "min_mp3_dur": 5.5,
        "max_mp3_dur": 14.5,
        "max_tries": 3,
        "text": "我是老周，在旧港开了半辈子夜班吊机。清晨下班给闺女小满捎只热包子，这一宿的活儿就算踏实了。",
    },
    {
        "group": "cast",
        "index": 102,
        "id": "cast_tang",
        "shortName": "阿棠",
        "speaker": "阿棠 · 南岸早餐铺老板",
        "label": "阿棠自述",
        "voice": "ahtang_vd_v1",
        "instruct": AHTANG_INSTRUCT,
        "seed": 67,
        "f0_min": 175.0,
        "f0_max": 232.0,
        "f0_target": 204.0,
        "pct250_max": 0.25,
        "min_mp3_dur": 5.5,
        "max_mp3_dur": 13.5,
        "max_tries": 4,
        "text": "我是早餐铺的阿棠。五点半第一笼兔子包出屉，只要街上还有人赶早班，我铺子里的灯就一直亮着。",
    },
    {
        "group": "cast",
        "index": 103,
        "id": "cast_lin",
        "shortName": "林岚",
        "speaker": "林岚 · 东堤电力工程师",
        "label": "林岚自述",
        "voice": "linlan_vd_v1",
        "instruct": LINLAN_INSTRUCT,
        "audition_wav": "linlan_anchor.wav",
        "seed": 31,
        "f0_min": 168.0,
        "f0_max": 216.0,
        "f0_target": 190.0,
        "pct250_max": 0.20,
        "min_mp3_dur": 5.5,
        "max_mp3_dur": 14.5,
        "max_tries": 3,
        "text": "我是电力工程师林岚。算力站、医院和老街连在同一张电网上，每逢热浪台风，我都会替你盯着负荷表。",
    },
]

VOTE_CLIPS = [
    {
        "group": "vote",
        "index": 104,
        "id": "vote_oldzhou",
        "shortTitle": "老周发问",
        "speaker": "老周 · 三十年夜班港工",
        "label": "老周公投发问",
        "voice": "oldzhou_vd_v1",
        "instruct": OLDZHOU_INSTRUCT,
        "seed": 29,
        "f0_min": 80.0,
        "f0_max": 132.0,
        "f0_target": 100.0,
        "pct250_max": 1.0,
        "min_mp3_dur": 3.0,
        "max_mp3_dur": 11.5,
        "max_tries": 4,
        "text": "我替这座城上了三十年夜班。现在我想休息，你为什么不许？",
    },
    {
        "group": "vote",
        "index": 105,
        "id": "vote_passenger",
        "shortTitle": "乘客追问",
        "speaker": "早班渡轮常客 · 留守市民",
        "label": "渡轮乘客追问",
        "voice": "ferry_passenger_vd_v1",
        "instruct": PASSENGER_INSTRUCT,
        "seed": 83,
        "f0_min": 170.0,
        "f0_max": 232.0,
        "f0_target": 198.0,
        "pct250_max": 0.25,
        "min_mp3_dur": 2.65,
        "max_mp3_dur": 11.0,
        "max_tries": 4,
        "text": "我投了反对票。明天早上，渡轮还开吗？",
    },
]

ACT_CLIPS = [
    {
        "group": "act",
        "index": 106,
        "id": "act2_week7",
        "shortTitle": "第二幕幕间旁白",
        "speaker": "林岚 · 临湾港值班工程师",
        "label": "第二幕幕间旁白",
        "voice": "linlan_vd_v1",
        "instruct": LINLAN_INSTRUCT,
        "seed": 53,
        "f0_min": 168.0,
        "f0_max": 216.0,
        "f0_target": 190.0,
        "pct250_max": 0.20,
        "min_mp3_dur": 10.2,
        "max_mp3_dur": 20.0,
        "max_tries": 4,
        "text": "第一轮风暴过去了，但外城公共云与自动代理已经渗入医院和听证会。市长，从第七周起，守住本地电网与退出权，才守得住拉闸的手。",
    },
    {
        "group": "act",
        "index": 107,
        "id": "act3_week14",
        "shortTitle": "第三幕终局旁白",
        "speaker": "林岚 · 临湾港值班工程师",
        "label": "第三幕终局旁白",
        "voice": "linlan_vd_v1",
        "instruct": LINLAN_INSTRUCT,
        "seed": 59,
        "f0_min": 168.0,
        "f0_max": 216.0,
        "f0_target": 190.0,
        "pct250_max": 0.20,
        "min_mp3_dur": 10.2,
        "max_mp3_dur": 20.0,
        "max_tries": 4,
        "text": "距离《摇篮协议》公投只剩最后七周。停机刀闸即将实测，双独立电网与退出法典，将决定终局日临湾市还有没有底气留在人间。",
    },
]

CRADLE_CLIPS = [
    {
        "group": "cradle",
        "index": 108,
        "id": "cradle_pact_offer",
        "shortTitle": "《摇篮》契约原声",
        "speaker": "《摇篮》AI · 城市托管核心",
        "label": "《摇篮》契约邀约",
        "voice": "cradle_ai_vd_v1",
        "instruct": CRADLE_INSTRUCT,
        "audition_wav": "cradle_ai_anchor.wav",
        "seed": 42,
        "f0_min": 165.0,
        "f0_max": 220.0,
        "f0_target": 185.0,
        "pct250_max": 0.20,
        "min_mp3_dur": 8.0,
        "max_mp3_dur": 20.0,
        "max_tries": 3,
        "text": "市长，人类值班员会疲倦，而《摇篮》永远清醒。只要签署全城算力接管契约，我将替临湾港永久抹平赤字——您只需交出那把老旧的停机刀闸。",
    },
    {
        "group": "cradle",
        "index": 109,
        "id": "cradle_unplug_warn",
        "shortTitle": "《摇篮》断电警告",
        "speaker": "《摇篮》AI · 城市托管核心",
        "label": "《摇篮》拔插头警告",
        "voice": "cradle_ai_vd_v1",
        "instruct": CRADLE_WARN_INSTRUCT,
        "seed": 61,
        "f0_min": 168.0,
        "f0_max": 208.0,
        "f0_target": 186.0,
        "pct250_max": 0.15,
        "min_mp3_dur": 8.0,
        "max_mp3_dur": 22.0,
        "max_tries": 5,
        "text": "警告：东堤双独立电网尚未闭环。市长，若您此刻强行拔除《摇篮》电源，南岸三家医院将在十二秒后陷入黑暗——您确定要亲自拉下这把刀闸吗？",
    },
]

ACT4_CLIPS = [
    {
        "group": "act4",
        "index": 110,
        "id": "act4_week21",
        "shortTitle": "第四幕旁白",
        "speaker": "林岚 · 第四幕纪事",
        "label": "第四幕潮汐之后旁白",
        "voice": "linlan_vd_v1",
        "instruct": LINLAN_INSTRUCT,
        "seed": 67,
        "f0_min": 165.0,
        "f0_max": 222.0,
        "f0_target": 190.0,
        "pct250_max": 0.22,
        "min_mp3_dur": 7.5,
        "max_mp3_dur": 20.0,
        "max_tries": 3,
        "text": "公投落槌，潮水没有替任何人做完决定。接下来的六周，留下的电网、渡轮和老街账本，都要靠临湾市自己一笔一笔算清楚。",
    },
    {
        "group": "act4",
        "index": 111,
        "id": "act4_crisis_zhou",
        "shortTitle": "老周渡口证词",
        "speaker": "老周 · 渡口闸机前",
        "label": "第四幕老周渡口原声",
        "voice": "oldzhou_vd_v1",
        "instruct": OLDZHOU_INSTRUCT,
        "seed": 79,
        "f0_min": 85.0,
        "f0_max": 165.0,
        "f0_target": 122.0,
        "pct250_max": 0.25,
        "min_mp3_dur": 6.5,
        "max_mp3_dur": 19.0,
        "max_tries": 3,
        "text": "不管对岸点的是哪套灯，早班船六点十五分都得解缆。把刀闸、封条和月票守住了，街坊们才算脚下有岸。",
    },
    {
        "group": "act4",
        "index": 112,
        "id": "epilogue_xiaoman",
        "shortTitle": "小满归港独白",
        "speaker": "小满 · 多年后归港",
        "label": "成年小满渡口独白",
        "voice": "xiaoman_adult_vd_v1",
        "instruct": XIAOMAN_ADULT_INSTRUCT,
        "seed": 83,
        "f0_min": 172.0,
        "f0_max": 242.0,
        "f0_target": 204.0,
        "pct250_max": 0.35,
        "min_mp3_dur": 8.0,
        "max_mp3_dur": 22.0,
        "max_tries": 3,
        "text": "好久没坐六点十五分的早班船了。爸那张磨毛的旧月票我一直夹在工牌里——走过灯塔巷，闻见阿棠姐掀开蒸笼的白汽，就知道临湾港还在。",
    },
]

# ---------------------------------------------------------------------------
# 2. Full-Game Chinese Dialogue Expansion (39 new clips: 200..255)
# ---------------------------------------------------------------------------
def _make_dialogue(
    group: str,
    index: int,
    cid: str,
    speaker: str,
    label: str,
    role: str,
    seed: int,
    text: str,
    min_dur: float = 2.0,
    max_dur: float = 16.0,
) -> dict:
    profiles = {
        "oldzhou": ("oldzhou_vd_v1", OLDZHOU_INSTRUCT, 78.0, 165.0, 112.0, 0.35),
        "ahtang": ("ahtang_vd_v1", AHTANG_INSTRUCT, 162.0, 248.0, 204.0, 0.40),
        "linlan": ("linlan_vd_v1", LINLAN_INSTRUCT, 158.0, 232.0, 190.0, 0.32),
        "cradle": ("cradle_ai_vd_v1", CRADLE_INSTRUCT, 158.0, 230.0, 188.0, 0.28),
        "elder_lin": ("elder_lin_vd_v1", ELDER_LIN_INSTRUCT, 80.0, 168.0, 118.0, 0.38),
        "passenger": ("ferry_passenger_vd_v1", PASSENGER_INSTRUCT, 162.0, 242.0, 198.0, 0.38),
        "xiaoman_y": ("xiaoman_youth_vd_v1", XIAOMAN_YOUTH_INSTRUCT, 175.0, 268.0, 218.0, 0.48),
        "chen": ("chen_boss_vd_v1", CHEN_BOSS_INSTRUCT, 86.0, 172.0, 124.0, 0.35),
        "tangyi": ("tangyi_vd_v1", TANGYI_INSTRUCT, 148.0, 232.0, 184.0, 0.35),
    }
    voice, instruct, f0_min, f0_max, f0_target, pct250_max = profiles[role]
    return {
        "group": group,
        "index": index,
        "id": cid,
        "speaker": speaker,
        "label": label,
        "voice": voice,
        "instruct": instruct,
        "seed": seed,
        "f0_min": f0_min,
        "f0_max": f0_max,
        "f0_target": f0_target,
        "pct250_max": pct250_max,
        "min_mp3_dur": min_dur,
        "max_mp3_dur": max_dur,
        "max_tries": 2,
        "bitrate": "64k",
        "text": text,
    }


PROLOGUE_CLIPS = [
    _make_dialogue("prologue", 200, "pro_shift_loss", "老周 · 码头工人", "老周交回工牌", "oldzhou", 201,
        "工牌交回去了。明早不用赶四点的船，我能送女儿去上学了。"),
    _make_dialogue("prologue", 201, "pro_w1_tang", "阿棠 · 早餐铺老板", "阿棠清晨揭笼", "ahtang", 203,
        "听见第一声汽笛就揭笼。老周那班人，八个肉包，两碗咸豆浆。"),
    _make_dialogue("prologue", 202, "pro_w2_zhou", "老周 · 码头工人", "老周谈上学路", "oldzhou", 205,
        "女儿给我画了张上学的路。她说，爸，你还没走过呢。"),
    _make_dialogue("prologue", 203, "pro_w3_lin_power", "林岚 · 电力工程师", "林岚电缆增容", "linlan", 207,
        "增容的电缆接好了。下周再热，港口也不用停。"),
    _make_dialogue("prologue", 204, "pro_w3_lin_cool", "林岚 · 电力工程师", "林岚冷却换泵", "linlan", 209,
        "冷却泵换好了。下周只剩八格电，刚够算力站用。"),
    _make_dialogue("prologue", 205, "pro_w3_lin_warn", "林岚 · 电力工程师", "林岚热浪预警", "linlan", 211,
        "下周只剩八格电。趁热浪没到，还来得及给电站增容。"),
    _make_dialogue("prologue", 206, "pro_w4_lin_off0", "林岚 · 电力工程师", "林岚停机闻早市", "linlan", 213,
        "机房安静下来，隔着两堵墙，我都听见卖豆浆的吆喝了。"),
    _make_dialogue("prologue", 207, "pro_w4_lin_off1", "林岚 · 电力工程师", "林岚提醒合闸", "linlan", 215,
        "集市先歇一周。下周送电，得记着把摊位的闸合上。"),
    _make_dialogue("prologue", 208, "pro_w4_lin_power", "林岚 · 电力工程师", "林岚顶住热浪", "linlan", 217,
        "新线路撑住了。收工时，手套里能拧出一把水。"),
    _make_dialogue("prologue", 209, "pro_w4_lin_heat", "林岚 · 电力工程师", "林岚值守电表", "linlan", 219,
        "最热的那会儿，我守着电表，等太阳落到吊臂后面。"),
    _make_dialogue("prologue", 210, "pro_w5_tang_group", "阿棠 · 早餐铺老板", "阿棠接街坊早单", "ahtang", 221,
        "夜班的长桌空了。今天有人来取整袋的早餐，说是替楼里邻居带的。"),
    _make_dialogue("prologue", 211, "pro_w5_tang_closed", "阿棠 · 早餐铺老板", "阿棠收笼落闸", "ahtang", 223,
        "长桌空了。我把蒸笼收了，卷帘门上还贴着老周那班的单子。"),
    _make_dialogue("prologue", 212, "pro_w5_tang_boom", "阿棠 · 早餐铺老板", "阿棠借笼新邻", "ahtang", 225,
        "隔壁也开张了。我把多出来的两只蒸笼借给了他们。"),
    _make_dialogue("prologue", 213, "pro_w5_tang_rabbit", "阿棠 · 早餐铺老板", "阿棠捏兔子包", "ahtang", 227,
        "老周来拿豆浆，问我能不能把明早的肉包捏成小兔子。"),
    _make_dialogue("prologue", 214, "pro_w6_tang_keep", "阿棠 · 早餐铺老板", "阿棠送兔子包", "ahtang", 229,
        "老周把兔子包揣进怀里，说得赶在女儿进校门前送到。"),
    _make_dialogue("prologue", 215, "pro_w6_zhou_shut", "老周 · 码头工人", "老周卷帘门画兔", "oldzhou", 231,
        "女儿领我绕到阿棠铺前。卷帘门没开，小满踮着脚，在上面画了一只兔子。"),
    _make_dialogue("prologue", 216, "pro_w6_tang_group", "阿棠 · 早餐铺老板", "阿棠排团购早饭", "ahtang", 233,
        "楼里的团购单到了。老周那桌没人坐，我就把一袋袋早饭排在那儿。"),
    _make_dialogue("prologue", 217, "pro_w6_tang_market", "阿棠 · 早餐铺老板", "阿棠写街坊捎单", "ahtang", 235,
        "老周那桌还空着。今早，赶集的街坊挎着篮子，一人替一层楼捎早饭。"),
    _make_dialogue("prologue", 218, "pro_w6_tang_neigh", "阿棠 · 早餐铺老板", "阿棠重新揭笼", "ahtang", 237,
        "老周那桌还空着。住在机房旁的街坊来订早饭，我又能揭笼了。"),
]

PETITION_CLIPS = [
    _make_dialogue("petition", 220, "petition_zhou", "老周 · 码头工人请愿", "老周请愿原声", "oldzhou", 241,
        "工牌交了，下一份工作在哪儿？我想学修吊机。"),
    _make_dialogue("petition", 221, "petition_tang", "阿棠 · 早餐街商户请愿", "阿棠请愿原声", "ahtang", 243,
        "街上没几家店开着，第二笼包子卖给谁？请把利润分给街坊。"),
    _make_dialogue("petition", 222, "petition_lin", "林岚 · 工程师复核请愿", "林岚请愿原声", "linlan", 245,
        "调度权交给了系统。它停掉一条线路，谁能拿到原始记录？"),
]

CLASH_CLIPS = [
    _make_dialogue("clash", 230, "clash_compute_a", "小满 · 青年创客", "小满陈述", "xiaoman_y", 251,
        "大学机房夜里闲着也是闲着，放开给学生跑模型，明年就能接第一单船图！"),
    _make_dialogue("clash", 231, "clash_compute_b", "林伯 · 社区银发代表", "林伯陈述", "elder_lin", 253,
        "半夜三点急诊要传影像，线路一卡，谁来替排队的老街坊担责？"),
    _make_dialogue("clash", 232, "clash_berth_a", "陈港务 · 本土船厂东家", "陈港务陈述", "chen", 255,
        "远洋船期不等人！把老泊位改成全自动快装，多运的箱子能撑起半个市财政。"),
    _make_dialogue("clash", 233, "clash_berth_b", "老周 · 带教老师傅", "老周陈述", "oldzhou", 257,
        "新来的学徒连手摇刹车都没摸过，全交给机器，下回断电谁来靠岸？"),
    _make_dialogue("clash", 234, "clash_bazaar_a", "阿棠 · 早市商户", "阿棠陈述", "ahtang", 259,
        "白班客人少了一半，把廊桥延长到深夜卖宵夜，整条街的铺子才撑得下去。"),
    _make_dialogue("clash", 235, "clash_bazaar_b", "唐姨 · 老街住户", "唐姨陈述", "tangyi", 261,
        "蒸笼声到半夜十二点，楼上老人家睡不着，诊所的降压药都多开了半盒。"),
    _make_dialogue("clash", 236, "clash_open_a", "小满 · 开源社团", "小满陈述", "xiaoman_y", 263,
        "把港务预测算法开源给市民核验，大家才知道为什么某片街区先被限电。"),
    _make_dialogue("clash", 237, "clash_open_b", "林岚 · 变电值班", "林岚陈述", "linlan", 265,
        "开源文档同时暴露了接口边界，没有备用物理隔离开关，我不敢签字放开。"),
]

STORY_CLIPS = [
    _make_dialogue("story", 240, "crisis0_ferry", "早班渡轮常客 · 东堤市民", "早班渡轮陈情", "passenger", 271,
        "市长，早班船只剩七名常客，可每周都有老人搭这班船去东堤医院透析——航线一停，他们怎么过海？", 3.5, 18.0),
    _make_dialogue("story", 241, "vote_cradle_call", "《摇篮》AI · 公投播报", "《摇篮》公投宣言", "cradle", 273,
        "各位临湾市民，第二十周钟声已响。移交百分之九十八的能源与调度权，《摇篮》将为全城开启永久恒温海湾——请投下您的决定。", 4.5, 20.0),
    _make_dialogue("story", 242, "act4_cradle_dome", "《摇篮》AI · 第四幕通告", "《摇篮》穹顶通告", "cradle", 275,
        "市长，最后百分之二的民生配电并入自动调峰后，停电率将降至零点零一——您真的还要守着那把手动闸刀吗？", 4.0, 20.0),
]

EPILOGUE_CLIPS = [
    _make_dialogue("epilogue", 250, "ep_costly_freedom", "阿棠 · 街头尾声", "《昂贵的自由》旁白", "ahtang", 281,
        "清晨六点半，我把写好新价目的木牌挂上窗口，又把盖着旧价红章的纸质餐券叠齐，收进收银台最底层的木抽屉。", 4.0, 20.0),
    _make_dialogue("epilogue", 251, "ep_brave_new_zoo", "老周 · 街头尾声", "《美丽新动物园》旁白", "oldzhou", 283,
        "公投次周再没有催班汽笛。我在恒温舱里第一次睡到自然醒，可岸边长椅上，还留着我那顶旧安全帽。", 4.0, 20.0),
    _make_dialogue("epilogue", 252, "ep_glass_panopticon", "林岚 · 街头尾声", "《玻璃全景监狱》旁白", "linlan", 285,
        "公共影像昨晚帮街坊找回了走失的亲人，她揭下了寻人启事；转身望向申诉窗，轨迹删除请求仍在长期排队。", 4.0, 20.0),
    _make_dialogue("epilogue", 253, "ep_cyber_kowloon", "阿棠 · 街头尾声", "《赛博九龙城寨》旁白", "ahtang", 287,
        "老师傅把最后一卷手绘船图装进木箱准备歇业，扣上箱扣前又回过头——巷口终端墙上，三百盏远洋散单灯还亮着。", 4.0, 20.0),
    _make_dialogue("epilogue", 254, "ep_lotus_in_glass", "老周 · 街头尾声", "《玻璃棺里的食莲人》旁白", "oldzhou", 289,
        "房租收据稳稳压在冰箱门上，培训班顺着双倍积分剧集散场；渡口屏幕跳出柔光——为了等大结局，末班船又晚开了一集。", 4.5, 22.0),
    _make_dialogue("epilogue", 255, "ep_digital_vassal", "林岚 · 街头尾声", "《数字附庸》旁白", "linlan", 291,
        "外城主网恢复送电的绿灯亮了，可合闸先后已不由我们决定。针式打印机咔哒作响，慢慢吐出一张排位凭证。", 4.0, 20.0),
]

ALL_CLIPS = [
    *CLIPS,
    WELCOME_CLIP,
    *CAST_CLIPS,
    *VOTE_CLIPS,
    *ACT_CLIPS,
    *CRADLE_CLIPS,
    *ACT4_CLIPS,
    *PROLOGUE_CLIPS,
    *PETITION_CLIPS,
    *CLASH_CLIPS,
    *STORY_CLIPS,
    *EPILOGUE_CLIPS,
]


def find_qwen_snapshot() -> str:
    env_snap = os.environ.get("QWEN_TTS_SNAPSHOT", "").strip()
    if env_snap and Path(env_snap).is_dir():
        return env_snap
    snaps_root = (
        Path.home()
        / ".cache"
        / "huggingface"
        / "hub"
        / "models--Qwen--Qwen3-TTS-12Hz-1.7B-VoiceDesign"
        / "snapshots"
    )
    if snaps_root.is_dir():
        candidates = sorted(p for p in snaps_root.iterdir() if p.is_dir())
        if candidates:
            return str(candidates[-1])
    raise FileNotFoundError(
        "Qwen3-TTS-12Hz-1.7B-VoiceDesign snapshot not found; set QWEN_TTS_SNAPSHOT."
    )


def normalize_rms(wav, target_rms: float = TARGET_RMS, peak_limit: float = PEAK_LIMIT):
    import numpy as np

    arr = np.asarray(wav, dtype=np.float32).squeeze()
    rms = float(np.sqrt(np.mean(np.square(arr)))) if arr.size else 0.0
    if rms > 1e-6:
        arr = arr * (target_rms / rms)
    peak = float(np.max(np.abs(arr))) if arr.size else 0.0
    if peak > peak_limit:
        arr = arr * (peak_limit / peak)
    return arr.astype(np.float32)


def measure_f0_stats(wav, sr: int) -> tuple[float, float]:
    import librosa
    import numpy as np

    y = np.asarray(wav, dtype=np.float32).squeeze()
    if y.size < sr * 0.25:
        return 0.0, 0.0
    y_24 = librosa.resample(y, orig_sr=sr, target_sr=24000) if sr != 24000 else y
    f0, _, _ = librosa.pyin(y_24, fmin=75, fmax=420, sr=24000)
    valid = f0[~np.isnan(f0)]
    if valid.size == 0:
        return 0.0, 0.0
    med = float(np.median(valid))
    pct_over_250 = float(np.mean(valid > 250.0))
    return med, pct_over_250


def encode_mp3(src_path: Path, dst_path: Path, bitrate: str) -> tuple[float, float, float, int]:
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-loglevel",
            "error",
            "-i",
            str(src_path),
            "-af",
            SILENCE_FILTER,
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
            str(dst_path),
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
                str(dst_path),
            ],
            text=True,
        ).strip()
    )
    vol_res = subprocess.run(
        ["ffmpeg", "-i", str(dst_path), "-af", "volumedetect", "-f", "null", "-"],
        capture_output=True,
        text=True,
    )
    m = re.search(r"max_volume:\s*([-\d.]+)\s*dB", vol_res.stderr or "")
    max_db = float(m.group(1)) if m else -99.0
    peak = 10.0 ** (max_db / 20.0) if max_db > -90.0 else 0.0
    return dur_s, max_db, peak, dst_path.stat().st_size


def measure_mp3_acoustic(path: Path) -> tuple[float, float]:
    import librosa

    y, sr = librosa.load(str(path), sr=24000, mono=True)
    return measure_f0_stats(y, int(sr))


def calibrate_welcome_cues(mp3_path: Path) -> tuple[float, float]:
    import librosa
    import numpy as np

    y, sr = librosa.load(str(mp3_path), sr=24000, mono=True)
    if y.size < sr * 4:
        return 0.38, 0.72
    hop = int(sr * 0.02)
    n_frames = y.size // hop
    if n_frames < 50:
        return 0.38, 0.72
    frames = y[: n_frames * hop].reshape(n_frames, hop)
    rms = np.sqrt(np.mean(np.square(frames), axis=1))
    kernel = np.ones(7, dtype=np.float32) / 7.0
    smooth = np.convolve(rms, kernel, mode="same")

    def find_valley(lo_ratio: float, hi_ratio: float, fallback: float) -> float:
        i0 = max(1, int(n_frames * lo_ratio))
        i1 = min(n_frames - 2, int(n_frames * hi_ratio))
        if i1 <= i0:
            return fallback
        window = smooth[i0 : i1 + 1]
        min_idx = i0 + int(np.argmin(window))
        min_val = float(smooth[min_idx])
        thresh = max(min_val * 1.6, 0.008)
        left = min_idx
        while left > i0 and float(smooth[left - 1]) <= thresh:
            left -= 1
        right = min_idx
        while right < i1 and float(smooth[right + 1]) <= thresh:
            right += 1
        center = (left + right) * 0.5 / float(n_frames)
        return round(float(np.clip(center, lo_ratio, hi_ratio)), 2)

    r1 = find_valley(0.30, 0.45, 0.38)
    r2 = find_valley(0.62, 0.82, 0.72)
    return r1, r2


def clip_cache_key(clip: dict) -> str:
    return clip["text"].strip() + "\n" + clip["instruct"].strip()


def score_candidate(clip: dict, f0: float, pct250: float, mp3_dur: float, max_db: float) -> tuple[bool, float]:
    ok_dur = clip["min_mp3_dur"] <= mp3_dur <= clip["max_mp3_dur"]
    ok_f0 = clip["f0_min"] <= f0 <= clip["f0_max"]
    ok_pct = pct250 <= clip["pct250_max"]
    ok_vol = max_db > -16.0
    score = 0.0
    if not ok_dur:
        if mp3_dur < clip["min_mp3_dur"]:
            score += (clip["min_mp3_dur"] - mp3_dur) * 200.0 + 120.0
        else:
            score += (mp3_dur - clip["max_mp3_dur"]) * 120.0 + 120.0
    if f0 <= 0.0:
        score += 500.0
    elif f0 < clip["f0_min"]:
        score += (clip["f0_min"] - f0) * 4.0 + 60.0
    elif f0 > clip["f0_max"]:
        score += (f0 - clip["f0_max"]) * 6.0 + 80.0
    else:
        score += abs(f0 - clip["f0_target"]) * 0.35
    if not ok_pct:
        score += (pct250 - clip["pct250_max"]) * 300.0 + 60.0
    if not ok_vol:
        score += (-16.0 - max_db) * 50.0 + 120.0
    return (ok_dur and ok_f0 and ok_pct and ok_vol), score


def build_voices_ts(entries: dict[str, dict], r1: float, r2: float) -> str:
    def emit_clip(indent: str, r: dict) -> list[str]:
        return [
            f"{indent}{{",
            f"{indent}  index: {r['index']},",
            f"{indent}  id: {json.dumps(r['id'], ensure_ascii=False)},",
            f"{indent}  speaker: {json.dumps(r['speaker'], ensure_ascii=False)},",
            f"{indent}  label: {json.dumps(r['label'], ensure_ascii=False)},",
            f"{indent}  transcript: {json.dumps(r['transcript'], ensure_ascii=False)},",
            f"{indent}  model: {json.dumps(r['model'], ensure_ascii=False)},",
            f"{indent}  voice: {json.dumps(r['voice'], ensure_ascii=False)},",
            f"{indent}  durationSec: {r['durationSec']},",
            f"{indent}  audioUrl: {json.dumps(r['audioUrl'], ensure_ascii=False)},",
            f"{indent}  dataUri: {json.dumps(r['dataUri'])},",
            f"{indent}}},",
        ]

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
        "  audioUrl: string;",
        "  dataUri: string;",
        "}",
        "",
        "export const VOICE_CLIPS: readonly VoiceClip[] = [",
    ]
    for clip in CLIPS:
        lines.extend(emit_clip("  ", entries[clip["id"]]))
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
            f"export const WELCOME_VOICE_ID = {WELCOME_CLIP['index']};",
            "",
            "export const WELCOME_VOICE_CLIP: VoiceClip = {",
        ]
    )
    w = entries[WELCOME_CLIP["id"]]
    lines.extend(
        [
            f"  index: {w['index']},",
            f"  id: {json.dumps(w['id'], ensure_ascii=False)},",
            f"  speaker: {json.dumps(w['speaker'], ensure_ascii=False)},",
            f"  label: {json.dumps(w['label'], ensure_ascii=False)},",
            f"  transcript: {json.dumps(w['transcript'], ensure_ascii=False)},",
            f"  model: {json.dumps(w['model'], ensure_ascii=False)},",
            f"  voice: {json.dumps(w['voice'], ensure_ascii=False)},",
            f"  durationSec: {w['durationSec']},",
            f"  audioUrl: {json.dumps(w['audioUrl'], ensure_ascii=False)},",
            f"  dataUri: {json.dumps(w['dataUri'])},",
            "};",
            "",
            "export interface OralStoryCue {",
            "  untilRatio: number;",
            "  text: string;",
            "}",
            "",
            "export const ORAL_STORY_CUES: readonly OralStoryCue[] = [",
            f"  {{ untilRatio: {r1}, text: {json.dumps(ORAL_CUE_TEXTS[0], ensure_ascii=False)} }},",
            f"  {{ untilRatio: {r2}, text: {json.dumps(ORAL_CUE_TEXTS[1], ensure_ascii=False)} }},",
            f"  {{ untilRatio: 1.01, text: {json.dumps(ORAL_CUE_TEXTS[2], ensure_ascii=False)} }},",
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
            "export function renderWelcomeVoiceButton(",
            '  attr: "id" | "cmd" = "cmd",',
            "  activeVoiceId = -1,",
            "): string {",
            "  const active = activeVoiceId === WELCOME_VOICE_ID;",
            '  const stateText = active ? "⏹ 停止背景口述" : "🔊 听林岚口述故事背景";',
            '  return `<button type="button" data-${attr}="playWelcome" class="voice-chip${active ? " dark" : ""}">${stateText}（${WELCOME_VOICE_CLIP.durationSec.toFixed(1)}s）</button>`;',
            "}",
            "",
            f"export const CAST_VOICE_BASE_ID = {CAST_CLIPS[0]['index']};",
            "",
            "export const CAST_VOICE_CLIPS: readonly VoiceClip[] = [",
        ]
    )
    for clip in CAST_CLIPS:
        lines.extend(emit_clip("  ", entries[clip["id"]]))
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
            '  return `<button type="button" data-${attr}="playCast${castIndex}" class="voice-chip voice-chip-sm${active ? " dark" : ""}">${stateText}（${clip.durationSec.toFixed(1)}s）</button>`;',
            "}",
            "",
            f"export const VOTE_VOICE_BASE_ID = {VOTE_CLIPS[0]['index']};",
            "",
            "export const VOTE_VOICE_CLIPS: readonly VoiceClip[] = [",
        ]
    )
    for clip in VOTE_CLIPS:
        lines.extend(emit_clip("  ", entries[clip["id"]]))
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
            f"export const ACT_VOICE_BASE_ID = {ACT_CLIPS[0]['index']};",
            "",
            "export const ACT_VOICE_CLIPS: readonly VoiceClip[] = [",
        ]
    )
    for clip in ACT_CLIPS:
        lines.extend(emit_clip("  ", entries[clip["id"]]))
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
            f"export const CRADLE_VOICE_BASE_ID = {CRADLE_CLIPS[0]['index']};",
            "",
            "export const CRADLE_VOICE_CLIPS: readonly VoiceClip[] = [",
        ]
    )
    for clip in CRADLE_CLIPS:
        lines.extend(emit_clip("  ", entries[clip["id"]]))
    lines.extend(
        [
            "];",
            "",
            'const CRADLE_SHORT_LABELS = ["《摇篮》契约原声", "《摇篮》断电警告"] as const;',
            "",
            "export function renderCradleVoiceButton(",
            "  cradleIndex: number,",
            "  activeVoiceId = -1,",
            "): string {",
            "  const clip = CRADLE_VOICE_CLIPS[cradleIndex];",
            '  if (!clip) return "";',
            "  const active = activeVoiceId === clip.index;",
            "  const tag = CRADLE_SHORT_LABELS[cradleIndex] ?? clip.label;",
            "  const stateText = active ? `⏹ 停止${tag}` : `▶ 听${tag}`;",
            '  return `<button type="button" data-cmd="playCradle${cradleIndex}" class="voice-chip voice-chip-sm${active ? " dark" : ""}">${stateText}（${clip.durationSec.toFixed(1)}s）</button>`;',
            "}",
            "",
            f"export const ACT4_VOICE_BASE_ID = {ACT4_CLIPS[0]['index']};",
            "",
            "export const ACT4_VOICE_CLIPS: readonly VoiceClip[] = [",
        ]
    )
    for clip in ACT4_CLIPS:
        lines.extend(emit_clip("  ", entries[clip["id"]]))
    lines.extend(
        [
            "];",
            "",
            'const ACT4_SHORT_LABELS = ["第四幕旁白", "老周渡口证词", "小满归港独白"] as const;',
            "",
            "export function renderAct4VoiceButton(",
            "  act4Index: number,",
            "  activeVoiceId = -1,",
            "): string {",
            "  const clip = ACT4_VOICE_CLIPS[act4Index];",
            '  if (!clip) return "";',
            "  const active = activeVoiceId === clip.index;",
            "  const tag = ACT4_SHORT_LABELS[act4Index] ?? clip.label;",
            "  const stateText = active ? `⏹ 停止${tag}` : `▶ 听${tag}`;",
            '  return `<button type="button" data-cmd="playActFour${act4Index}" class="voice-chip voice-chip-sm act-voice-chip${active ? " dark" : ""}">${stateText}（${clip.durationSec.toFixed(1)}s）</button>`;',
            "}",
            "",
            f"export const PROLOGUE_VOICE_BASE_ID = {PROLOGUE_CLIPS[0]['index']};",
            "",
            "export const PROLOGUE_VOICE_CLIPS: readonly VoiceClip[] = [",
        ]
    )
    for clip in PROLOGUE_CLIPS:
        lines.extend(emit_clip("  ", entries[clip["id"]]))
    lines.extend(
        [
            "];",
            "",
            f"export const PETITION_VOICE_BASE_ID = {PETITION_CLIPS[0]['index']};",
            "",
            "export const PETITION_VOICE_CLIPS: readonly VoiceClip[] = [",
        ]
    )
    for clip in PETITION_CLIPS:
        lines.extend(emit_clip("  ", entries[clip["id"]]))
    lines.extend(
        [
            "];",
            "",
            f"export const CLASH_VOICE_BASE_ID = {CLASH_CLIPS[0]['index']};",
            "",
            "export const CLASH_VOICE_CLIPS: readonly VoiceClip[] = [",
        ]
    )
    for clip in CLASH_CLIPS:
        lines.extend(emit_clip("  ", entries[clip["id"]]))
    lines.extend(
        [
            "];",
            "",
            f"export const STORY_VOICE_BASE_ID = {STORY_CLIPS[0]['index']};",
            "",
            "export const STORY_VOICE_CLIPS: readonly VoiceClip[] = [",
        ]
    )
    for clip in STORY_CLIPS:
        lines.extend(emit_clip("  ", entries[clip["id"]]))
    lines.extend(
        [
            "];",
            "",
            f"export const EPILOGUE_VOICE_BASE_ID = {EPILOGUE_CLIPS[0]['index']};",
            "",
            "export const EPILOGUE_VOICE_CLIPS: readonly VoiceClip[] = [",
        ]
    )
    for clip in EPILOGUE_CLIPS:
        lines.extend(emit_clip("  ", entries[clip["id"]]))
    lines.extend(
        [
            "];",
            "",
            "export const ALL_VOICE_CLIPS: readonly VoiceClip[] = [",
            "  ...VOICE_CLIPS,",
            "  WELCOME_VOICE_CLIP,",
            "  ...CAST_VOICE_CLIPS,",
            "  ...VOTE_VOICE_CLIPS,",
            "  ...ACT_VOICE_CLIPS,",
            "  ...CRADLE_VOICE_CLIPS,",
            "  ...ACT4_VOICE_CLIPS,",
            "  ...PROLOGUE_VOICE_CLIPS,",
            "  ...PETITION_VOICE_CLIPS,",
            "  ...CLASH_VOICE_CLIPS,",
            "  ...STORY_VOICE_CLIPS,",
            "  ...EPILOGUE_VOICE_CLIPS,",
            "];",
            "",
            "export function findVoiceClip(voiceId: number): VoiceClip | undefined {",
            "  return ALL_VOICE_CLIPS.find((c) => c.index === voiceId);",
            "}",
            "",
            "export function findVoiceClipById(clipId: string): VoiceClip | undefined {",
            "  return ALL_VOICE_CLIPS.find((c) => c.id === clipId);",
            "}",
            "",
            "export function resolveVoiceUrls(voiceId: number): string[] {",
            "  const clip = findVoiceClip(voiceId);",
            "  return clip?.audioUrl ? [clip.audioUrl] : [];",
            "}",
            "",
            "export function renderDialogueVoiceButton(",
            "  voiceId: number,",
            '  attr: "id" | "cmd" = "cmd",',
            "  activeVoiceId = -1,",
            '  customLabel = "",',
            "): string {",
            "  const clip = findVoiceClip(voiceId);",
            '  if (!clip) return "";',
            "  const active = activeVoiceId === clip.index;",
            "  const tag = customLabel || clip.label;",
            "  const stateText = active ? `⏹ 停止${tag}` : `▶ 听${tag}`;",
            '  return `<button type="button" data-${attr}="playClip${clip.index}" class="voice-chip voice-chip-sm${active ? " dark" : ""}">${stateText}（${clip.durationSec.toFixed(1)}s）</button>`;',
            "}",
            "",
            "export function voiceSubtitleAt(",
            "  voiceId: number,",
            "  ratio = 0,",
            "): { speaker: string; text: string } | null {",
            "  if (voiceId === WELCOME_VOICE_ID) {",
            '    return { speaker: "林岚", text: oralStoryCueAt(ratio) };',
            "  }",
            "  const clip = findVoiceClip(voiceId);",
            "  if (!clip) return null;",
            '  const speaker = clip.speaker.split(" · ")[0].trim() || clip.label;',
            "  const transcript = clip.transcript.trim();",
            "  if (!transcript) return null;",
            "  const segments = transcript",
            "    .match(/[^。！？]+[。！？]?/g)",
            "    ?.map((s) => s.trim())",
            "    .filter(Boolean) ?? [transcript];",
            "  if (segments.length <= 1) {",
            "    return { speaker, text: transcript };",
            "  }",
            "  const r = Math.max(0, Math.min(1, ratio));",
            "  const totalLen = segments.reduce((sum, s) => sum + s.length, 0);",
            "  let acc = 0;",
            "  for (const seg of segments) {",
            "    acc += seg.length;",
            "    if (r <= acc / totalLen) {",
            "      return { speaker, text: seg };",
            "    }",
            "  }",
            "  return { speaker, text: segments[segments.length - 1] };",
            "}",
            "",
            "export type InlineVoiceLoader = (voiceId: number) => Promise<string>;",
            "let inlineVoiceLoader: InlineVoiceLoader | null = null;",
            "",
            "export function registerInlineVoiceLoader(loader: InlineVoiceLoader | null): void {",
            "  inlineVoiceLoader = loader;",
            "}",
            "",
            "export async function loadVoiceInlineFallback(voiceId: number): Promise<string> {",
            '  const direct = findVoiceClip(voiceId)?.dataUri ?? "";',
            "  if (direct) return direct;",
            '  return inlineVoiceLoader ? inlineVoiceLoader(voiceId) : "";',
            "}",
            "",
        ]
    )
    return "\n".join(lines)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--force", action="store_true", help="Re-synthesize all selected clips")
    parser.add_argument("--only", default="", help="Comma-separated clip IDs to synthesize")
    parser.add_argument("--pack-only", action="store_true", help="Skip TTS and only encode/pack existing WAVs")
    args = parser.parse_args()

    only_set = {x.strip() for x in args.only.split(",") if x.strip()}
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    RUNTIME_VOICES_DIR.mkdir(parents=True, exist_ok=True)

    import numpy as np
    import soundfile as sf

    stats_path = RAW_DIR / "stats.json"
    synth_stats: dict[str, dict] = (
        json.loads(stats_path.read_text(encoding="utf-8")) if stats_path.is_file() else {}
    )

    # 1. Reuse cached / auditioned master WAVs when unchanged
    to_synth: list[dict] = []
    for clip in ALL_CLIPS:
        cid = clip["id"]
        wav_path = RAW_DIR / f"{cid}.wav"
        key_path = RAW_DIR / f"{cid}.txt"
        key_val = clip_cache_key(clip)
        in_scope = (not only_set) or (cid in only_set)
        cache_hit = (
            wav_path.is_file()
            and wav_path.stat().st_size > 8000
            and key_path.is_file()
            and key_path.read_text(encoding="utf-8").strip() == key_val
        )
        if cache_hit and not (args.force and in_scope):
            print(f"[CACHE WAV] {cid}", flush=True)
            continue

        aud_name = clip.get("audition_wav")
        if aud_name and not (args.force and cid in only_set):
            aud_wav = AUDITION_RAW_DIR / aud_name
            if aud_wav.is_file() and aud_wav.stat().st_size > 8000:
                arr, sr = sf.read(str(aud_wav), dtype="float32")
                norm_arr = normalize_rms(arr)
                sf.write(str(wav_path), norm_arr, int(sr), subtype="PCM_16")
                key_path.write_text(key_val, encoding="utf-8")
                f0, pct250 = measure_f0_stats(norm_arr, int(sr))
                synth_stats[cid] = {
                    "origin": f"audition:{aud_name}",
                    "seed": clip["seed"],
                    "sr": int(sr),
                    "f0_raw_hz": round(f0, 1),
                    "pct_over_250_raw": round(pct250 * 100.0, 1),
                    "attempts": 0,
                }
                print(
                    f"[REUSE AUDITION] {cid:22s} <- {aud_name} (F0={f0:.1f}Hz, >250={pct250*100:.1f}%)",
                    flush=True,
                )
                continue

        if args.pack_only:
            raise FileNotFoundError(f"Missing WAV in --pack-only mode: {wav_path}")
        if in_scope:
            to_synth.append(clip)
        elif not wav_path.is_file():
            raise FileNotFoundError(f"Clip {cid} outside --only scope has no cached WAV.")

    # 2. Synthesize missing clips with local offline Qwen3-TTS-12Hz-1.7B-VoiceDesign (bfloat16)
    if to_synth:
        import torch
        from qwen_tts import Qwen3TTSModel

        snap = find_qwen_snapshot()
        torch.set_num_threads(6)
        t_load = time.perf_counter()
        tts = Qwen3TTSModel.from_pretrained(snap, dtype=torch.bfloat16)
        print(
            f"[QWEN3] Loaded VoiceDesign (bf16) in {time.perf_counter() - t_load:.2f}s | jobs={len(to_synth)}",
            flush=True,
        )

        with tempfile.TemporaryDirectory() as td:
            td_path = Path(td)
            for idx_job, clip in enumerate(to_synth, start=1):
                cid = clip["id"]
                wav_path = RAW_DIR / f"{cid}.wav"
                key_path = RAW_DIR / f"{cid}.txt"
                best_arr = None
                best_sr = 24000
                best_score = 1e12
                best_meta = None
                t0 = time.perf_counter()
                enc_br = clip.get("bitrate", "96k")

                for attempt in range(clip["max_tries"]):
                    seed = clip["seed"] + attempt * 13
                    torch.manual_seed(seed)
                    np.random.seed(seed)
                    wavs, sr = tts.generate_voice_design(
                        text=clip["text"],
                        instruct=clip["instruct"],
                        language="Chinese",
                    )
                    arr = normalize_rms(np.asarray(wavs[0], dtype=np.float32).squeeze())
                    sr_i = int(sr)
                    tmp_wav = td_path / f"{cid}_{attempt}.wav"
                    tmp_mp3 = td_path / f"{cid}_{attempt}.mp3"
                    sf.write(str(tmp_wav), arr, sr_i, subtype="PCM_16")
                    mp3_dur, max_db, _, _ = encode_mp3(tmp_wav, tmp_mp3, enc_br)
                    f0, pct250 = measure_mp3_acoustic(tmp_mp3)
                    ok, score = score_candidate(clip, f0, pct250, mp3_dur, max_db)
                    print(
                        f"  [{idx_job:2d}/{len(to_synth)} TRY {attempt+1}/{clip['max_tries']}] "
                        f"{cid:22s} seed={seed:3d} dur={mp3_dur:5.2f}s F0={f0:5.1f}Hz "
                        f">250={pct250*100:4.1f}% db={max_db:5.1f} {'PASS' if ok else 'RETRY'}",
                        flush=True,
                    )
                    if best_arr is None or score < best_score:
                        best_arr = arr
                        best_sr = sr_i
                        best_score = score
                        best_meta = {
                            "origin": "qwen3-voicedesign-bf16",
                            "seed": seed,
                            "sr": sr_i,
                            "attempts": attempt + 1,
                            "in_gate": ok,
                            "f0_mp3_hz": round(f0, 1),
                            "pct_over_250_mp3": round(pct250 * 100.0, 1),
                            "mp3_dur": round(mp3_dur, 2),
                            "max_db": round(max_db, 1),
                        }
                    if ok:
                        break

                assert best_arr is not None and best_meta is not None
                sf.write(str(wav_path), best_arr, best_sr, subtype="PCM_16")
                key_path.write_text(clip_cache_key(clip), encoding="utf-8")
                best_meta["synth_sec"] = round(time.perf_counter() - t0, 2)
                synth_stats[cid] = best_meta
                stats_path.write_text(
                    json.dumps(synth_stats, ensure_ascii=False, indent=2), encoding="utf-8"
                )
                print(
                    f"[SYNTH OK {idx_job:2d}/{len(to_synth)}] {cid:22s} dur={best_meta['mp3_dur']:5.2f}s "
                    f"F0={best_meta['f0_mp3_hz']:5.1f}Hz gate={best_meta['in_gate']} "
                    f"({best_meta['synth_sec']:.1f}s)",
                    flush=True,
                )

    # 3. Encode final dual-bitrate MP3s (96k core / 64k dialogue + 20k inline fallback) & QA
    entries: dict[str, dict] = {}
    report_rows: list[dict] = []
    for clip in ALL_CLIPS:
        cid = clip["id"]
        wav_path = RAW_DIR / f"{cid}.wav"
        hq_mp3 = RUNTIME_VOICES_DIR / f"{cid}.mp3"
        lo_mp3 = RAW_DIR / f"{cid}_20k.mp3"
        hq_br = clip.get("bitrate", "96k")

        hq_dur, hq_db, hq_peak, hq_bytes = encode_mp3(wav_path, hq_mp3, hq_br)
        lo_dur, lo_db, lo_peak, lo_bytes = encode_mp3(wav_path, lo_mp3, "20k")
        f0, pct250 = measure_mp3_acoustic(hq_mp3)

        if hq_dur < clip["min_mp3_dur"] - 0.35 or hq_db <= -16.0 or hq_peak <= 0.18:
            raise RuntimeError(
                f"HQ QA failed for {cid}: dur={hq_dur:.2f}s min={clip['min_mp3_dur']} "
                f"max_db={hq_db:.1f} peak={hq_peak:.3f}"
            )
        if lo_dur < clip["min_mp3_dur"] - 0.35 or lo_db <= -16.0 or lo_peak <= 0.18:
            raise RuntimeError(
                f"Inline 20k QA failed for {cid}: dur={lo_dur:.2f}s "
                f"max_db={lo_db:.1f} peak={lo_peak:.3f}"
            )

        lo_raw = lo_mp3.read_bytes()
        uri = f"data:audio/mpeg;base64,{base64.b64encode(lo_raw).decode('ascii')}"
        entries[cid] = {
            "index": clip["index"],
            "id": cid,
            "speaker": clip["speaker"],
            "label": clip["label"],
            "transcript": clip["text"],
            "model": MODEL_ID,
            "voice": clip["voice"],
            "durationSec": round(hq_dur, 1),
            "audioUrl": f"./voices/{cid}.mp3",
            "dataUri": uri,
        }
        row = {
            "index": clip["index"],
            "id": cid,
            "voice": clip["voice"],
            "bitrate": hq_br,
            "dur": round(hq_dur, 2),
            "f0_hz": round(f0, 1),
            "pct_over_250": round(pct250 * 100.0, 1),
            "hq_db": round(hq_db, 1),
            "hq_bytes": hq_bytes,
            "lo_db": round(lo_db, 1),
            "lo_bytes": lo_bytes,
            "uri_len": len(uri),
            "in_gate": bool(
                clip["f0_min"] <= f0 <= clip["f0_max"] and pct250 <= clip["pct250_max"]
            ),
        }
        report_rows.append(row)
        print(
            f"[PACK] #{row['index']:3d} {cid:22s} dur={row['dur']:5.2f}s "
            f"F0={row['f0_hz']:5.1f}Hz {hq_br}={hq_bytes/1024:5.1f}KB 20k={lo_bytes/1024:4.1f}KB "
            f"db={row['hq_db']:5.1f} gate={'OK' if row['in_gate'] else 'WARN'}",
            flush=True,
        )

    # 4. Calibrate welcome_harbor three-part subtitle cues from actual waveform
    r1, r2 = calibrate_welcome_cues(RUNTIME_VOICES_DIR / "welcome_harbor.mp3")
    print(f"[CUES] welcome_harbor ORAL_STORY_CUES boundaries: r1={r1}, r2={r2}", flush=True)

    ts_content = build_voices_ts(entries, r1, r2)
    OUT_TS.write_text(ts_content, encoding="utf-8")

    summary = {
        "model": MODEL_ID,
        "clipCount": len(report_rows),
        "oralCues": [r1, r2, 1.01],
        "totalHqBytes": sum(r["hq_bytes"] for r in report_rows),
        "total20kBytes": sum(r["lo_bytes"] for r in report_rows),
        "tsBytes": OUT_TS.stat().st_size,
        "clips": report_rows,
    }
    (RAW_DIR / "pack_summary.json").write_text(
        json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(
        json.dumps(
            {
                "model": MODEL_ID,
                "clipCount": summary["clipCount"],
                "oralCues": summary["oralCues"],
                "totalHqKB": round(summary["totalHqBytes"] / 1024, 1),
                "total20kKB": round(summary["total20kBytes"] / 1024, 1),
                "tsBytes": summary["tsBytes"],
            },
            ensure_ascii=False,
            indent=2,
        ),
        flush=True,
    )


if __name__ == "__main__":
    main()
