#!/usr/bin/env python3
"""Generate 16 offline character voice clips via local Qwen3-TTS-12Hz-1.7B-VoiceDesign.

Outputs:
  - art/runtime/voices/<id>.mp3  (24 kHz mono 128 kbps HQ external voice pack)
  - art/source/voices/<id>_20k.mp3 (24 kHz mono 20 kbps inline fallback; gitignored)
  - voices.ts                    (metadata, audioUrl, 20 kbps dataUri, UI helpers & subtitles)

All paths are resolved relative to the repo root or Path.home() / environment variables;
no personal usernames or machine-specific home paths are embedded.
"""
from __future__ import annotations

import argparse
import base64
import json
import os
import re
import shutil
import subprocess
import sys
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

ALL_CLIPS = [*CLIPS, WELCOME_CLIP, *CAST_CLIPS, *VOTE_CLIPS, *ACT_CLIPS, *CRADLE_CLIPS, *ACT4_CLIPS]

# Localized EN / JA voice design scripts for flagship international packs (art/runtime/voices/{en,ja}/).
LOCALIZED_CLIPS: dict[str, list[dict]] = {
    "en": [
        {
            "id": "welcome_harbor",
            "voice": "linlan_en_v1",
            "instruct": "Thirty-two-year-old female harbor electrical chief engineer, calm and grounded mid-low natural voice, crisp and steady late-night control-room composure, never overly sweet.",
            "seed": 41,
            "min_mp3_dur": 12.0,
            "max_mp3_dur": 34.0,
            "max_tries": 3,
            "text": "This is Linwan Harbor at five-thirty in the morning. In twenty weeks, the Cradle Protocol goes to a city-wide vote—deciding whether machines take permanent custody of our grid. Keep the cargo moving, and keep at least three breakfast shops lit—prove humanity can still hold the helm.",
        },
        {
            "id": "cast_zhou",
            "voice": "oldzhou_en_v1",
            "instruct": "Fifty-four-year-old veteran dock crane foreman, warm gravelly baritone with weathered sea-air depth, unhurried, honest craftsmanship.",
            "seed": 19,
            "min_mp3_dur": 4.5,
            "max_mp3_dur": 15.0,
            "max_tries": 3,
            "text": "I am Old Zhou. Thirty years on the night crane shift—bringing my daughter a warm bun after dawn makes every hour worth it.",
        },
        {
            "id": "cast_tang",
            "voice": "ahtang_en_v1",
            "instruct": "Twenty-nine-year-old coastal breakfast shop owner, warm, brisk, down-to-earth alto voice with early morning neighborhood warmth.",
            "seed": 67,
            "min_mp3_dur": 4.5,
            "max_mp3_dur": 15.0,
            "max_tries": 3,
            "text": "I'm Ah-Tang at the South Shore steamer stall. First basket opens at five-thirty—as long as folks catch the early shift, my lights stay on.",
        },
        {
            "id": "cast_lin",
            "voice": "linlan_en_v1",
            "instruct": "Thirty-two-year-old female harbor electrical chief engineer, clear, composed mid-low voice, steady and dependable.",
            "seed": 31,
            "min_mp3_dur": 4.5,
            "max_mp3_dur": 15.0,
            "max_tries": 3,
            "text": "I am Lin Lan, grid engineer on East Pier. Hospitals, compute hubs, and Old Street share one wire—every heatwave, I watch the load sheet for you.",
        },
        {
            "id": "vote_oldzhou",
            "voice": "oldzhou_en_v1",
            "instruct": "Fifty-four-year-old tired veteran dock foreman, low gravelly voice, restrained dignity and quiet weight.",
            "seed": 29,
            "min_mp3_dur": 2.5,
            "max_mp3_dur": 11.0,
            "max_tries": 3,
            "text": "I worked the night shift for this harbor for thirty years. Now I want to rest—why won't you let me?",
        },
        {
            "id": "vote_passenger",
            "voice": "passenger_en_v1",
            "instruct": "Thirty-six-year-old female morning ferry commuter, plain, slightly tired natural alto voice with quiet concern.",
            "seed": 83,
            "min_mp3_dur": 2.2,
            "max_mp3_dur": 10.0,
            "max_tries": 3,
            "text": "I voted no. Tomorrow morning... will the early ferry still run?",
        },
    ],
    "ja": [
        {
            "id": "welcome_harbor",
            "voice": "linlan_ja_v1",
            "instruct": "三十二歳の港湾電力チーフエンジニア女性。落ち着いた自然な中低音で、深夜当直室のような冷静さと芯の強さがあり、甘すぎず明瞭に語る。",
            "seed": 41,
            "min_mp3_dur": 12.0,
            "max_mp3_dur": 34.0,
            "max_tries": 3,
            "text": "こちらは臨湾港、午前五時半。二十週後、超知能ゆりかご協定の住民投票が行われます。遠洋貨物船を満たし、少なくとも三軒の朝食堂の灯りを守ってください。人間がまだ舵を取れると示すために。",
        },
        {
            "id": "cast_zhou",
            "voice": "oldzhou_ja_v1",
            "instruct": "五十四歳のベテラン港湾クレーン作業長。潮風に鍛えられた低く渋いバリトン、穏やかで実直な語り口。",
            "seed": 19,
            "min_mp3_dur": 4.5,
            "max_mp3_dur": 15.0,
            "max_tries": 3,
            "text": "俺は老周だ。旧港で三十年夜勤クレーンを動かしてきた。明け方に娘へ温かい肉まんを買って帰れば、一晩の苦労も報われる。",
        },
        {
            "id": "cast_tang",
            "voice": "ahtang_ja_v1",
            "instruct": "二十九歳の海辺の朝食堂の女店主。気さくで温かく、早朝の湯気が似合う自然な中音域の女性声。",
            "seed": 67,
            "min_mp3_dur": 4.5,
            "max_mp3_dur": 15.0,
            "max_tries": 3,
            "text": "南岸で朝食堂をやっている阿棠よ。五時半に最初の蒸籠が開くの。早番の人がいる限り、この店の灯りは消さないわ。",
        },
        {
            "id": "cast_lin",
            "voice": "linlan_ja_v1",
            "instruct": "三十二歳の港湾電力エンジニア女性。明瞭で落ち着いた中低音、責任感のあるプロフェッショナルな口調。",
            "seed": 31,
            "min_mp3_dur": 4.5,
            "max_mp3_dur": 15.0,
            "max_tries": 3,
            "text": "電力エンジニアの林嵐です。病院も算力拠点も旧市街も一本の送電網で繋がっています。熱波の夜も、負荷表は私が監視します。",
        },
        {
            "id": "vote_oldzhou",
            "voice": "oldzhou_ja_v1",
            "instruct": "五十四歳の疲れた港湾ベテラン工頭。低くかすれた声で静かに問いかける。",
            "seed": 29,
            "min_mp3_dur": 2.5,
            "max_mp3_dur": 11.0,
            "max_tries": 3,
            "text": "三十年、この港の夜勤を支えてきた。そろそろ休みたいんだ。どうして許してくれない？",
        },
        {
            "id": "vote_passenger",
            "voice": "passenger_ja_v1",
            "instruct": "三十六歳の早朝フェリー通勤女性。控えめで少し疲れた自然な中音、切実な問いかけ。",
            "seed": 83,
            "min_mp3_dur": 2.2,
            "max_mp3_dur": 10.0,
            "max_tries": 3,
            "text": "反対票を入れました。明日の朝も、始発の連絡船は出ますよね？",
        },
    ],
}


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
    hop = int(sr * 0.02)  # 20 ms frames
    n_frames = y.size // hop
    if n_frames < 50:
        return 0.38, 0.72
    frames = y[: n_frames * hop].reshape(n_frames, hop)
    rms = np.sqrt(np.mean(np.square(frames), axis=1))
    # Smooth over 7 frames (~140 ms) to find genuine inter-sentence pause valleys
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
        'import { getLang, type PortSimLang } from "./i18n.ts";',
        "",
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
            "  return `<button type=\"button\" data-cmd=\"playCradle${cradleIndex}\" class=\"voice-chip voice-chip-sm${active ? \" dark\" : \"\"}\">${stateText}（${clip.durationSec.toFixed(1)}s）</button>`;",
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
            "export const ALL_VOICE_CLIPS: readonly VoiceClip[] = [",
            "  ...VOICE_CLIPS,",
            "  WELCOME_VOICE_CLIP,",
            "  ...CAST_VOICE_CLIPS,",
            "  ...VOTE_VOICE_CLIPS,",
            "  ...ACT_VOICE_CLIPS,",
            "  ...CRADLE_VOICE_CLIPS,",
            "  ...ACT4_VOICE_CLIPS,",
            "];",
            "",
            "export function findVoiceClip(voiceId: number): VoiceClip | undefined {",
            "  return ALL_VOICE_CLIPS.find((c) => c.index === voiceId);",
            "}",
            "",
            "export function resolveVoiceUrls(",
            "  voiceId: number,",
            "  lang: PortSimLang = getLang(),",
            "): string[] {",
            "  const clip = findVoiceClip(voiceId);",
            "  if (!clip?.audioUrl) return [];",
            '  if (lang === "en" || lang === "ja") {',
            "    return [`./voices/${lang}/${clip.id}.mp3`, clip.audioUrl];",
            "  }",
            "  return [clip.audioUrl];",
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


def run_localized_pack(lang: str, only_set: set[str], force: bool, pack_only: bool) -> None:
    import numpy as np
    import soundfile as sf

    lang_name = "English" if lang == "en" else "Japanese"
    raw_dir = RAW_DIR / lang
    out_dir = RUNTIME_VOICES_DIR / lang
    raw_dir.mkdir(parents=True, exist_ok=True)
    out_dir.mkdir(parents=True, exist_ok=True)

    clips = LOCALIZED_CLIPS[lang]
    selected = [c for c in clips if (not only_set) or (c["id"] in only_set)]
    to_synth: list[dict] = []
    for clip in selected:
        wav_path = raw_dir / f"{clip['id']}.wav"
        key_path = raw_dir / f"{clip['id']}.txt"
        key_val = json.dumps(
            {"lang": lang, "id": clip["id"], "voice": clip["voice"], "text": clip["text"], "instruct": clip["instruct"]},
            ensure_ascii=False,
            sort_keys=True,
        )
        hit = (
            wav_path.is_file()
            and wav_path.stat().st_size > 8000
            and key_path.is_file()
            and key_path.read_text(encoding="utf-8").strip() == key_val
        )
        if hit and not force:
            print(f"[CACHE {lang.upper()}] {clip['id']}", flush=True)
            continue
        if pack_only:
            raise FileNotFoundError(f"Missing WAV in --pack-only mode: {wav_path}")
        to_synth.append({**clip, "_key": key_val})

    if to_synth:
        import torch
        from qwen_tts import Qwen3TTSModel

        snap = find_qwen_snapshot()
        torch.set_num_threads(6)
        t_load = time.perf_counter()
        tts = Qwen3TTSModel.from_pretrained(snap, dtype=torch.bfloat16)
        print(
            f"[QWEN3 {lang.upper()}] Loaded VoiceDesign (bf16) in {time.perf_counter() - t_load:.2f}s | jobs={len(to_synth)}",
            flush=True,
        )
        for clip in to_synth:
            cid = clip["id"]
            wav_path = raw_dir / f"{cid}.wav"
            key_path = raw_dir / f"{cid}.txt"
            t0 = time.perf_counter()
            best_arr = None
            best_sr = 24000
            for attempt in range(clip["max_tries"]):
                seed = clip["seed"] + attempt * 13
                torch.manual_seed(seed)
                np.random.seed(seed)
                wavs, sr = tts.generate_voice_design(
                    text=clip["text"],
                    instruct=clip["instruct"],
                    language=lang_name,
                )
                arr = normalize_rms(np.asarray(wavs[0], dtype=np.float32).squeeze())
                sr_i = int(sr)
                dur = float(arr.size) / float(sr_i)
                ok = clip["min_mp3_dur"] <= dur <= clip["max_mp3_dur"]
                print(
                    f"  [{lang.upper()} TRY {attempt+1}/{clip['max_tries']}] {cid:16s} dur={dur:5.2f}s {'PASS' if ok else 'RETRY'}",
                    flush=True,
                )
                best_arr, best_sr = arr, sr_i
                if ok:
                    break
            assert best_arr is not None
            sf.write(str(wav_path), best_arr, best_sr, subtype="PCM_16")
            key_path.write_text(clip["_key"], encoding="utf-8")
            print(f"[SYNTH {lang.upper()} OK] {cid:16s} ({time.perf_counter() - t0:.1f}s)", flush=True)

    rows = []
    for clip in selected:
        cid = clip["id"]
        wav_path = raw_dir / f"{cid}.wav"
        mp3_path = out_dir / f"{cid}.mp3"
        dur, max_db, peak, nbytes = encode_mp3(wav_path, mp3_path, "96k")
        if dur < clip["min_mp3_dur"] - 0.5 or max_db <= -16.0 or peak <= 0.18:
            raise RuntimeError(f"{lang.upper()} QA failed for {cid}: dur={dur:.2f}s db={max_db:.1f} peak={peak:.3f}")
        rows.append({"id": cid, "dur": round(dur, 2), "bytes": nbytes, "db": round(max_db, 1)})
        print(f"[PACK {lang.upper()}] {cid:16s} dur={dur:5.2f}s 96k={nbytes/1024:5.1f}KB db={max_db:5.1f}", flush=True)
    print(json.dumps({"lang": lang, "clips": rows, "totalKB": round(sum(r["bytes"] for r in rows) / 1024, 1)}, indent=2))


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--lang", choices=("zh", "en", "ja"), default="zh", help="Language voice pack to build")
    parser.add_argument("--force", action="store_true", help="Re-synthesize all selected clips")
    parser.add_argument("--only", default="", help="Comma-separated clip IDs to synthesize")
    parser.add_argument("--pack-only", action="store_true", help="Skip TTS and only encode/pack existing WAVs")
    args = parser.parse_args()

    only_set = {x.strip() for x in args.only.split(",") if x.strip()}
    if args.lang in ("en", "ja"):
        run_localized_pack(args.lang, only_set, args.force, args.pack_only)
        return
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    RUNTIME_VOICES_DIR.mkdir(parents=True, exist_ok=True)

    import numpy as np
    import soundfile as sf

    stats_path = RAW_DIR / "stats.json"
    synth_stats: dict[str, dict] = (
        json.loads(stats_path.read_text(encoding="utf-8")) if stats_path.is_file() else {}
    )

    # 1. Seed 6 exact auditioned master WAVs when missing (or forced) if available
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
                    f"[REUSE AUDITION] {cid:20s} <- {aud_name} (F0={f0:.1f}Hz, >250={pct250*100:.1f}%)",
                    flush=True,
                )
                continue

        if args.pack_only:
            raise FileNotFoundError(f"Missing WAV in --pack-only mode: {wav_path}")
        if in_scope:
            to_synth.append(clip)
        elif not wav_path.is_file():
            raise FileNotFoundError(f"Clip {cid} outside --only scope has no cached WAV.")

    # 2. Synthesize remaining clips with local Qwen3-TTS-12Hz-1.7B-VoiceDesign
    if to_synth:
        import torch
        from qwen_tts import Qwen3TTSModel

        snap = find_qwen_snapshot()
        torch.set_num_threads(6)
        t_load = time.perf_counter()
        tts = Qwen3TTSModel.from_pretrained(snap, dtype=torch.float32)
        print(
            f"[QWEN3] Loaded VoiceDesign in {time.perf_counter() - t_load:.2f}s | jobs={len(to_synth)}",
            flush=True,
        )

        with tempfile.TemporaryDirectory() as td:
            td_path = Path(td)
            for clip in to_synth:
                cid = clip["id"]
                wav_path = RAW_DIR / f"{cid}.wav"
                key_path = RAW_DIR / f"{cid}.txt"
                best_arr = None
                best_sr = 24000
                best_score = 1e12
                best_meta = None
                t0 = time.perf_counter()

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
                    mp3_dur, max_db, _, _ = encode_mp3(tmp_wav, tmp_mp3, "128k")
                    f0, pct250 = measure_mp3_acoustic(tmp_mp3)
                    ok, score = score_candidate(clip, f0, pct250, mp3_dur, max_db)
                    print(
                        f"  [TRY {attempt+1}/{clip['max_tries']}] {cid:20s} seed={seed:3d} "
                        f"dur={mp3_dur:5.2f}s F0={f0:5.1f}Hz >250={pct250*100:4.1f}% "
                        f"db={max_db:5.1f} {'PASS' if ok else 'RETRY'}",
                        flush=True,
                    )
                    if best_arr is None or score < best_score:
                        best_arr = arr
                        best_sr = sr_i
                        best_score = score
                        best_meta = {
                            "origin": "qwen3-voicedesign-synth",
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
                    f"[SYNTH OK] {cid:20s} dur={best_meta['mp3_dur']:5.2f}s "
                    f"F0={best_meta['f0_mp3_hz']:5.1f}Hz gate={best_meta['in_gate']} "
                    f"({best_meta['synth_sec']:.1f}s)",
                    flush=True,
                )

    # 3. Encode final dual-bitrate MP3s (128k HQ external + 20k inline fallback) & QA
    entries: dict[str, dict] = {}
    report_rows: list[dict] = []
    for clip in ALL_CLIPS:
        cid = clip["id"]
        wav_path = RAW_DIR / f"{cid}.wav"
        hq_mp3 = RUNTIME_VOICES_DIR / f"{cid}.mp3"
        lo_mp3 = RAW_DIR / f"{cid}_20k.mp3"

        hq_dur, hq_db, hq_peak, hq_bytes = encode_mp3(wav_path, hq_mp3, "128k")
        lo_dur, lo_db, lo_peak, lo_bytes = encode_mp3(wav_path, lo_mp3, "20k")
        f0, pct250 = measure_mp3_acoustic(hq_mp3)

        if hq_dur < clip["min_mp3_dur"] - 0.15 or hq_db <= -16.0 or hq_peak <= 0.18:
            raise RuntimeError(
                f"HQ QA failed for {cid}: dur={hq_dur:.2f}s min={clip['min_mp3_dur']} "
                f"max_db={hq_db:.1f} peak={hq_peak:.3f}"
            )
        if lo_dur < clip["min_mp3_dur"] - 0.15 or lo_db <= -16.0 or lo_peak <= 0.18:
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
            f"[PACK] #{row['index']:3d} {cid:20s} dur={row['dur']:5.2f}s "
            f"F0={row['f0_hz']:5.1f}Hz >250={row['pct_over_250']:4.1f}% "
            f"128k={hq_bytes/1024:5.1f}KB 20k={lo_bytes/1024:4.1f}KB "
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
