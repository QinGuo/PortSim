#!/usr/bin/env python3
"""
Synthesizes and masters 4 seamless, phase-locked stereo audio assets for PortSim v2.0:
  - art/runtime/audio/stem_harbor_warm.mp3    (25.60s loop @ 75 BPM: Nylon Guitar + Felt Piano + Bowed Cello)
  - art/runtime/audio/stem_cradle_glass.mp3   (25.60s loop @ 75 BPM: Glass Celesta + Airy Harmonic Pad)
  - art/runtime/audio/stem_storm_tension.mp3  (25.60s loop @ 75 BPM: Low Bowed Cello Ostinato + Muted Horn + Timpani)
  - art/runtime/audio/foley_harbor_bed.mp3    (24.00s seamless stereo ocean surf + distant harbor buoy shimmer)

All 3 music stems share exact sample length (25.60s = 8 bars @ 75 BPM) and circular FFT harbor reverb
so loop boundaries and live stem crossfades are mathematically click-free and harmonically locked.
"""
import math
import os
import subprocess
import tempfile
import wave
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT_DIR = os.path.join(ROOT, "art", "runtime", "audio")
os.makedirs(OUT_DIR, exist_ok=True)

SR = 44100
BPM = 75.0
BEAT = 60.0 / BPM          # 0.80 s
BAR = BEAT * 4.0           # 3.20 s
NUM_BARS = 8
LOOP_SEC = BAR * NUM_BARS  # 25.60 s
N_LOOP = int(round(LOOP_SEC * SR))

# Note frequencies (Hz) in G Major / E Minor coastal modal harmony
NOTE_HZ = {
    "E1": 41.20, "G1": 49.00, "A1": 55.00, "B1": 61.74,
    "C2": 65.41, "D2": 73.42, "E2": 82.41, "F#2": 92.50, "G2": 98.00, "A2": 110.00, "B2": 123.47,
    "C3": 130.81, "D3": 146.83, "E3": 164.81, "F#3": 185.00, "G3": 196.00, "A3": 220.00, "B3": 246.94,
    "C4": 261.63, "D4": 293.66, "E4": 329.63, "F#4": 369.99, "G4": 392.00, "A4": 440.00, "B4": 493.88,
    "C5": 523.25, "D5": 587.33, "E5": 659.25, "F#5": 739.99, "G5": 783.99, "A5": 880.00, "B5": 987.77,
    "D6": 1174.66, "E6": 1318.51,
}


def circular_add(buf: np.ndarray, start_s: float, sig: np.ndarray, pan: float = 0.0, gain: float = 1.0):
    """Add mono/stereo signal circularly into stereo buffer buf[2, N]."""
    n_total = buf.shape[1]
    start = int(round(start_s * SR)) % n_total
    lg = gain * math.cos((pan + 1.0) * math.pi * 0.25)
    rg = gain * math.sin((pan + 1.0) * math.pi * 0.25)
    if sig.ndim == 1:
        m = len(sig)
        idx = (start + np.arange(m)) % n_total
        np.add.at(buf[0], idx, sig * lg)
        np.add.at(buf[1], idx, sig * rg)
    else:
        m = sig.shape[1]
        idx = (start + np.arange(m)) % n_total
        np.add.at(buf[0], idx, sig[0] * gain)
        np.add.at(buf[1], idx, sig[1] * gain)


def karplus_nylon(freq: float, dur: float, rng: np.random.Generator, brightness: float = 0.56) -> np.ndarray:
    """Warm physical-modeled nylon acoustic guitar pluck with wooden body resonance."""
    n = int(round(dur * SR))
    period = max(2, int(round(SR / freq)))
    # Soft filtered burst for finger-plucked nylon warmth
    exc = rng.standard_normal(period)
    for _ in range(3):
        exc = 0.5 * (exc + np.roll(exc, 1))
    # Pluck-position comb notch (near bridge/soundhole ~24%)
    comb_shift = max(1, int(round(period * 0.24)))
    exc = exc - 0.55 * np.roll(exc, comb_shift)
    exc /= max(1e-6, np.max(np.abs(exc)))

    out = np.zeros(n, dtype=np.float64)
    out[:period] = exc
    decay = 0.9962 if freq < 260 else 0.9946
    b0 = 0.5 + 0.34 * brightness
    b1 = 1.0 - b0
    # Vectorized block recurrence (one period per step -> fast in pure numpy!)
    pos = period
    while pos < n:
        end = min(n, pos + period)
        chunk = end - pos
        prev = out[pos - period : pos - period + chunk]
        prev_shift = out[pos - period - 1 : pos - period - 1 + chunk] if pos - period - 1 >= 0 else np.roll(prev, 1)
        out[pos:end] = decay * (b0 * prev + b1 * prev_shift)
        pos = end

    # Spectral wooden guitar body shaping (115 Hz air mode + 240 Hz top plate + gentle HF roll-off)
    freqs = np.fft.rfftfreq(n, 1.0 / SR)
    spec = np.fft.rfft(out)
    body = (
        1.0
        + 0.42 * np.exp(-0.5 * ((freqs - 115.0) / 36.0) ** 2)
        + 0.30 * np.exp(-0.5 * ((freqs - 245.0) / 68.0) ** 2)
    ) / (1.0 + (freqs / 3400.0) ** 2.2)
    out = np.fft.irfft(spec * body, n=n)
    # Soft finger attack & smooth release
    att = min(n, int(0.009 * SR))
    rel = min(n, int(0.28 * SR))
    out[:att] *= np.linspace(0.0, 1.0, att)
    out[-rel:] *= np.linspace(1.0, 0.0, rel) ** 1.5
    return out


def felt_piano(freq: float, dur: float, vel: float = 0.8) -> np.ndarray:
    """Warm felt-hammer upright piano note with realistic partial decay & unison detune."""
    n = int(round(dur * SR))
    t = np.arange(n, dtype=np.float64) / SR
    sig = np.zeros(n, dtype=np.float64)
    inharm = 0.00018
    partials = [
        (1, 1.00, 1.05),
        (2, 0.52, 1.65),
        (3, 0.24, 2.40),
        (4, 0.11, 3.30),
        (5, 0.055, 4.40),
        (6, 0.025, 5.80),
    ]
    for k, amp, rate in partials:
        fk = freq * k * math.sqrt(1.0 + inharm * k * k)
        if fk > SR * 0.42:
            continue
        env = np.exp(-t * rate * (1.25 - 0.35 * vel))
        # Subtle detuned unison choir string pair
        sig += amp * env * (
            0.55 * np.sin(2.0 * math.pi * fk * t)
            + 0.45 * np.sin(2.0 * math.pi * (fk + 0.38 * (k ** 0.5)) * t + 0.7 * k)
        )
    # Soft felt-hammer thump
    thump_env = np.exp(-t * 48.0) * np.sin(2.0 * math.pi * max(90.0, freq * 0.5) * t)
    sig += 0.08 * vel * thump_env
    att = min(n, int(0.014 * SR))
    rel = min(n, int(0.35 * SR))
    sig[:att] *= np.sin(np.linspace(0.0, math.pi * 0.5, att))
    sig[-rel:] *= np.linspace(1.0, 0.0, rel) ** 1.4
    return sig * vel * 0.45


def bowed_cello(freq: float, dur: float, vel: float = 0.75, vibrato_hz: float = 5.1, depth: float = 0.0045) -> np.ndarray:
    """Expressive bowed cello with delayed vibrato and resonant wood body formants."""
    n = int(round(dur * SR))
    t = np.arange(n, dtype=np.float64) / SR
    vib_env = np.clip((t - 0.25) / 0.55, 0.0, 1.0)
    inst_freq = freq * (1.0 + depth * vib_env * np.sin(2.0 * math.pi * vibrato_hz * t))
    phase = 2.0 * math.pi * np.cumsum(inst_freq) / SR

    sig = np.zeros(n, dtype=np.float64)
    for k in range(1, 13):
        if freq * k > SR * 0.38:
            break
        # Natural bowed string harmonic slope
        amp = (1.0 / (k ** 1.18)) * (1.0 if k % 2 == 1 else 0.84)
        sig += amp * np.sin(k * phase + 0.15 * k)

    # Cello body resonance formants (A0=110, B1=210, wood=440, bridge=1050)
    freqs = np.fft.rfftfreq(n, 1.0 / SR)
    spec = np.fft.rfft(sig)
    formant = (
        0.55
        + 0.75 * np.exp(-0.5 * ((freqs - 205.0) / 70.0) ** 2)
        + 0.65 * np.exp(-0.5 * ((freqs - 440.0) / 130.0) ** 2)
        + 0.45 * np.exp(-0.5 * ((freqs - 1020.0) / 280.0) ** 2)
    ) / (1.0 + (freqs / 2600.0) ** 2.6)
    sig = np.fft.irfft(spec * formant, n=n)

    # Natural bow swell envelope
    att = min(n, int(0.32 * SR))
    rel = min(n, int(0.45 * SR))
    env = np.ones(n, dtype=np.float64)
    env[:att] = np.sin(np.linspace(0.0, math.pi * 0.5, att)) ** 1.4
    env[-rel:] = np.cos(np.linspace(0.0, math.pi * 0.5, rel)) ** 1.6
    # Subtle bow pressure breathing
    env *= 0.90 + 0.10 * np.sin(2.0 * math.pi * 0.45 * t)
    return sig * env * vel * 0.32


def glass_celesta(freq: float, dur: float, vel: float = 0.65) -> np.ndarray:
    """Crystalline glass marimba / celesta tone for Cradle AI order stem."""
    n = int(round(dur * SR))
    t = np.arange(n, dtype=np.float64) / SR
    sig = (
        1.00 * np.exp(-t * 1.35) * np.sin(2.0 * math.pi * freq * t)
        + 0.28 * np.exp(-t * 3.80) * np.sin(2.0 * math.pi * (freq * 2.0) * t + 0.4)
        + 0.16 * np.exp(-t * 6.50) * np.sin(2.0 * math.pi * (freq * 2.756) * t)
        + 0.07 * np.exp(-t * 10.2) * np.sin(2.0 * math.pi * (freq * 5.404) * t)
    )
    att = min(n, int(0.005 * SR))
    rel = min(n, int(0.22 * SR))
    sig[:att] *= np.linspace(0.0, 1.0, att)
    sig[-rel:] *= np.linspace(1.0, 0.0, rel)
    return sig * vel * 0.34


def airy_pad(freqs_list, dur: float, vel: float = 0.35) -> np.ndarray:
    """Warm stereo chorused pad chord."""
    n = int(round(dur * SR))
    t = np.arange(n, dtype=np.float64) / SR
    L = np.zeros(n, dtype=np.float64)
    R = np.zeros(n, dtype=np.float64)
    for idx, f in enumerate(freqs_list):
        det = 0.42 + 0.18 * idx
        L += 0.55 * np.sin(2.0 * math.pi * (f - det) * t + idx) + 0.18 * np.sin(2.0 * math.pi * (f * 2.0 - det) * t)
        R += 0.55 * np.sin(2.0 * math.pi * (f + det) * t + idx + 1.1) + 0.18 * np.sin(2.0 * math.pi * (f * 2.0 + det) * t)
    att = min(n, int(0.75 * SR))
    rel = min(n, int(0.95 * SR))
    env = np.ones(n, dtype=np.float64)
    env[:att] = np.sin(np.linspace(0.0, math.pi * 0.5, att))
    env[-rel:] = np.cos(np.linspace(0.0, math.pi * 0.5, rel))
    scale = vel * 0.18 / max(1, len(freqs_list))
    return np.vstack([L * env * scale, R * env * scale])


def muted_horn(freq: float, dur: float, vel: float = 0.65) -> np.ndarray:
    """Warm dark maritime French horn swell for storm/tension stem."""
    n = int(round(dur * SR))
    t = np.arange(n, dtype=np.float64) / SR
    sig = np.zeros(n, dtype=np.float64)
    for k, amp in [(1, 1.0), (2, 0.72), (3, 0.46), (4, 0.22), (5, 0.10), (6, 0.04)]:
        swell = np.sin(np.clip(t / dur, 0.0, 1.0) * math.pi) ** (0.7 + 0.3 * k)
        sig += amp * swell * np.sin(2.0 * math.pi * freq * k * t + 0.3 * k)
    return sig * vel * 0.24


def distant_timpani(freq: float, dur: float, vel: float = 0.7) -> np.ndarray:
    """Low resonant kettle drum heartbeat."""
    n = int(round(dur * SR))
    t = np.arange(n, dtype=np.float64) / SR
    pitch = freq * (1.0 + 0.14 * np.exp(-t * 16.0))
    phase = 2.0 * math.pi * np.cumsum(pitch) / SR
    sig = (
        np.exp(-t * 2.1) * np.sin(phase)
        + 0.36 * np.exp(-t * 4.4) * np.sin(phase * 1.504)
        + 0.16 * np.exp(-t * 7.5) * np.sin(phase * 1.995)
    )
    att = min(n, int(0.006 * SR))
    sig[:att] *= np.linspace(0.0, 1.0, att)
    return sig * vel * 0.46


def apply_circular_reverb(stereo: np.ndarray, rt60: float = 1.85, wet: float = 0.32, seed: int = 42) -> np.ndarray:
    """Circular stereo convolution hall reverb — preserves mathematically seamless loop."""
    rng = np.random.default_rng(seed)
    n = stereo.shape[1]
    ir_len = min(n, int(round(rt60 * 1.45 * SR)))
    t = np.arange(ir_len, dtype=np.float64) / SR
    decay = np.exp(-6.9 * t / rt60)
    out = np.zeros_like(stereo)
    freqs = np.fft.rfftfreq(n, 1.0 / SR)
    hf_damp = 1.0 / (1.0 + (freqs / 3200.0) ** 2.0)

    for ch in range(2):
        ir = np.zeros(n, dtype=np.float64)
        # Early reflections (wooden harbor hall)
        for ms, g in [(19, 0.34), (37, 0.25), (61, 0.18), (89, 0.14)]:
            idx = int(round((ms + ch * 4.5) * SR / 1000.0))
            if idx < n:
                ir[idx] += g
        tail = rng.standard_normal(ir_len) * decay * 0.14
        ir[:ir_len] += tail
        ir_spec = np.fft.rfft(ir) * hf_damp
        sig_spec = np.fft.rfft(stereo[ch])
        rev = np.fft.irfft(sig_spec * ir_spec, n=n)
        # Subtle cross-channel bloom for lush width
        out[ch] = (1.0 - wet) * stereo[ch] + wet * rev
    # Gentle stereo cross-feed on wet image
    l_mix = 0.88 * out[0] + 0.12 * out[1]
    r_mix = 0.88 * out[1] + 0.12 * out[0]
    return np.vstack([l_mix, r_mix])


def write_mp3(stereo: np.ndarray, out_path: str, bitrate: str = "72k", target_peak: float = 0.78):
    """Normalize cleanly, soft-limit, write temp WAV, and encode HQ stereo MP3 via ffmpeg."""
    peak = float(np.max(np.abs(stereo)))
    if peak > 1e-6:
        stereo = stereo * (target_peak / peak)
    # Soft analog tape warmth clip guard
    stereo = np.tanh(stereo * 1.08) / math.tanh(1.08) * target_peak
    interleaved = np.empty(stereo.shape[1] * 2, dtype=np.int16)
    interleaved[0::2] = np.clip(stereo[0] * 32767.0, -32767, 32767).astype(np.int16)
    interleaved[1::2] = np.clip(stereo[1] * 32767.0, -32767, 32767).astype(np.int16)

    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tf:
        wav_path = tf.name
    try:
        with wave.open(wav_path, "wb") as wf:
            wf.setnchannels(2)
            wf.setsampwidth(2)
            wf.setframerate(SR)
            wf.writeframes(interleaved.tobytes())
        subprocess.run(
            [
                "ffmpeg", "-y", "-v", "error",
                "-i", wav_path,
                "-c:a", "libmp3lame",
                "-b:a", bitrate,
                "-ar", "44100",
                "-ac", "2",
                out_path,
            ],
            check=True,
        )
    finally:
        if os.path.exists(wav_path):
            os.remove(wav_path)


def build_harbor_warm() -> np.ndarray:
    """Stem 1: Warm coastal harbor life — Nylon Guitar + Felt Piano + Bowed Cello."""
    rng = np.random.default_rng(101)
    buf = np.zeros((2, N_LOOP), dtype=np.float64)

    # 8-bar progression: Em9 | Cmaj9 | Gmaj9 | D6(add9) | Em9 | Cmaj9 | Am9 | D7sus4
    chords = [
        (["E2", "B2", "F#3", "G3", "D4"], ["E3", "B3", "G4", "F#4", "B3", "D4", "G4", "B3"]),
        (["C2", "G2", "D3", "E3", "B3"],  ["C3", "G3", "E4", "D4", "G3", "B3", "E4", "G3"]),
        (["G2", "D3", "A3", "B3", "F#4"], ["G3", "D4", "B4", "A4", "D4", "F#4", "B4", "D4"]),
        (["D2", "A2", "E3", "F#3", "B3"], ["D3", "A3", "F#4", "E4", "A3", "B3", "F#4", "A3"]),
        (["E2", "B2", "F#3", "G3", "D4"], ["E3", "B3", "G4", "F#4", "B3", "D4", "A4", "G4"]),
        (["C2", "G2", "D3", "E3", "B3"],  ["C3", "G3", "E4", "D4", "G3", "B3", "D4", "E4"]),
        (["A2", "E3", "B3", "C4", "G4"],  ["A3", "E4", "C5", "B4", "E4", "G4", "C5", "E4"]),
        (["D2", "A2", "E3", "G3", "A3"],  ["D3", "A3", "G4", "F#4", "A3", "D4", "E4", "A3"]),
    ]

    for bar_i, (piano_notes, arp) in enumerate(chords):
        bar_t = bar_i * BAR
        # Warm felt piano chord voiced gently on beat 1 and soft answer on beat 3.5
        for j, n_name in enumerate(piano_notes):
            circular_add(
                buf,
                bar_t + j * 0.032,
                felt_piano(NOTE_HZ[n_name], BAR * 1.12, vel=0.58 if j == 0 else 0.44),
                pan=-0.28 + j * 0.14,
                gain=0.52,
            )
        # Gentle beat 3.5 piano shimmer upper note
        top = piano_notes[-1]
        circular_add(
            buf,
            bar_t + 2.5 * BEAT,
            felt_piano(NOTE_HZ[top] * 2.0 if NOTE_HZ[top] < 380 else NOTE_HZ[top], BEAT * 2.2, vel=0.34),
            pan=0.22,
            gain=0.45,
        )
        # Acoustic nylon guitar eighth-note fingerpicking
        for step, n_name in enumerate(arp):
            st = bar_t + step * (BEAT * 0.5)
            accent = 0.68 if step in (0, 3, 6) else 0.48
            circular_add(
                buf,
                st,
                karplus_nylon(NOTE_HZ[n_name], BEAT * 2.6, rng, brightness=0.50 + 0.12 * (step % 2)),
                pan=-0.42 + (step % 3) * 0.12,
                gain=accent * 0.44,
            )

    # Expressive harbor bowed cello melody across the 8 bars (singing & nostalgic, never intrusive)
    cello_phrase = [
        (0.0 * BAR + 0.5 * BEAT, "B3", 2.5 * BEAT, 0.58),
        (0.0 * BAR + 3.0 * BEAT, "D4", 1.2 * BEAT, 0.52),
        (1.0 * BAR + 0.0 * BEAT, "E4", 3.4 * BEAT, 0.64),
        (2.0 * BAR + 0.0 * BEAT, "D4", 2.0 * BEAT, 0.56),
        (2.0 * BAR + 2.0 * BEAT, "B3", 2.0 * BEAT, 0.52),
        (3.0 * BAR + 0.0 * BEAT, "A3", 3.5 * BEAT, 0.54),
        (4.0 * BAR + 0.5 * BEAT, "G3", 1.5 * BEAT, 0.54),
        (4.0 * BAR + 2.0 * BEAT, "B3", 2.0 * BEAT, 0.60),
        (5.0 * BAR + 0.0 * BEAT, "D4", 2.0 * BEAT, 0.64),
        (5.0 * BAR + 2.0 * BEAT, "E4", 2.0 * BEAT, 0.62),
        (6.0 * BAR + 0.0 * BEAT, "G4", 2.5 * BEAT, 0.66),
        (6.0 * BAR + 2.5 * BEAT, "E4", 1.5 * BEAT, 0.58),
        (7.0 * BAR + 0.0 * BEAT, "D4", 3.6 * BEAT, 0.56),
    ]
    for st, n_name, dur, vel in cello_phrase:
        circular_add(buf, st, bowed_cello(NOTE_HZ[n_name], dur, vel=vel), pan=0.34, gain=0.62)

    return apply_circular_reverb(buf, rt60=2.05, wet=0.34, seed=201)


def build_cradle_glass() -> np.ndarray:
    """Stem 2: Cradle AI serene order — Crystalline glass celesta pulse + cool harmonic pad."""
    buf = np.zeros((2, N_LOOP), dtype=np.float64)
    chords = [
        (["E3", "B3", "F#4", "G4"], ["B4", "F#5", "G5", "D5", "B4", "E5", "F#5", "D5"]),
        (["C3", "G3", "D4", "E4"],  ["G4", "D5", "E5", "B4", "G4", "C5", "D5", "B4"]),
        (["G3", "D4", "A4", "B4"],  ["D5", "A5", "B5", "F#5", "D5", "G5", "A5", "F#5"]),
        (["D3", "A3", "E4", "F#4"], ["A4", "E5", "F#5", "D5", "A4", "B4", "E5", "D5"]),
        (["E3", "B3", "F#4", "G4"], ["B4", "G5", "F#5", "E5", "B4", "D5", "G5", "F#5"]),
        (["C3", "G3", "D4", "E4"],  ["G4", "E5", "D5", "B4", "G4", "D5", "E5", "B4"]),
        (["A3", "E4", "B4", "C5"],  ["E5", "B5", "C5", "G5", "E5", "A5", "B5", "G5"]),
        (["D3", "A3", "E4", "G4"],  ["A4", "E5", "G5", "F#5", "D5", "A5", "E5", "D5"]),
    ]

    for bar_i, (pad_notes, pulse) in enumerate(chords):
        bar_t = bar_i * BAR
        circular_add(
            buf,
            bar_t,
            airy_pad([NOTE_HZ[x] for x in pad_notes], BAR * 1.15, vel=0.58),
            gain=0.92,
        )
        # Precise crystalline eighth-note celesta/glass pulse (alternating stereo ping)
        for step, n_name in enumerate(pulse):
            st = bar_t + step * (BEAT * 0.5)
            vel = 0.55 if step % 2 == 0 else 0.38
            circular_add(
                buf,
                st,
                glass_celesta(NOTE_HZ[n_name], BEAT * 2.1, vel=vel),
                pan=-0.52 if step % 2 == 0 else 0.52,
                gain=0.50,
            )
    return apply_circular_reverb(buf, rt60=2.55, wet=0.44, seed=202)


def build_storm_tension() -> np.ndarray:
    """Stem 3: Maritime storm / civic tension — Low bowed cello ostinato + muted horn + timpani."""
    buf = np.zeros((2, N_LOOP), dtype=np.float64)
    roots = ["E2", "C2", "G1", "D2", "E2", "C2", "A1", "D2"]
    fifths = ["B2", "G2", "D2", "A2", "B2", "G2", "E2", "A2"]
    horns = ["E3", "C3", "D3", "A2", "G3", "E3", "C3", "D3"]

    for bar_i in range(NUM_BARS):
        bar_t = bar_i * BAR
        r_hz = NOTE_HZ[roots[bar_i]]
        f_hz = NOTE_HZ[fifths[bar_i]]
        # Deep bowed cello bass ostinato on quarter-note pulses
        for b in range(4):
            note_hz = r_hz if b in (0, 2) else f_hz
            vel = 0.72 if b == 0 else 0.52
            circular_add(
                buf,
                bar_t + b * BEAT,
                bowed_cello(note_hz, BEAT * 1.15, vel=vel, vibrato_hz=4.4, depth=0.003),
                pan=-0.22 if b % 2 == 0 else 0.22,
                gain=0.68,
            )
        # Muted maritime horn swell every bar
        circular_add(
            buf,
            bar_t + 0.15 * BEAT,
            muted_horn(NOTE_HZ[horns[bar_i]], BAR * 0.92, vel=0.60),
            pan=0.18 if bar_i % 2 == 0 else -0.18,
            gain=0.60,
        )
        # Distant heartbeat timpani on beat 1 & pickup on beat 3.5
        circular_add(buf, bar_t, distant_timpani(r_hz, BEAT * 1.8, vel=0.68), pan=-0.10, gain=0.62)
        if bar_i % 2 == 1:
            circular_add(buf, bar_t + 3.0 * BEAT, distant_timpani(f_hz * 0.5 if f_hz > 95 else f_hz, BEAT * 1.2, vel=0.45), pan=0.12, gain=0.52)

    return apply_circular_reverb(buf, rt60=2.30, wet=0.38, seed=203)


def build_foley_harbor_bed() -> np.ndarray:
    """24.00s seamless stereo organic harbor surf + soft breeze + distant warm foghorn buoy."""
    rng = np.random.default_rng(303)
    dur = 24.0
    n = int(round(dur * SR))
    t = np.arange(n, dtype=np.float64) / SR
    freqs = np.fft.rfftfreq(n, 1.0 / SR)

    # Generate stereo pink/brown coastal ocean noise via circular frequency shaping
    surf = np.zeros((2, n), dtype=np.float64)
    for ch in range(2):
        white = rng.standard_normal(n)
        spec = np.fft.rfft(white)
        # Deep warm coastal ocean rolloff + gentle lapping surf band
        pink_mask = 1.0 / np.maximum(1.0, (freqs / 48.0) ** 0.92)
        surf_band = 1.0 / (1.0 + (freqs / 980.0) ** 2.2)
        breeze_band = 0.24 * np.exp(-0.5 * ((freqs - 1650.0) / 520.0) ** 2)
        shaped = np.fft.irfft(spec * pink_mask * (surf_band + breeze_band), n=n)
        shaped /= max(1e-6, np.std(shaped))
        # Exact integer-cycle wave swells (3 swells & 5 ripples over 24s -> mathematically seamless!)
        swell = (
            0.58
            + 0.26 * np.sin(2.0 * math.pi * (3.0 / dur) * t + ch * 1.15)
            + 0.14 * np.sin(2.0 * math.pi * (5.0 / dur) * t + 0.6 + ch * 2.1)
        )
        surf[ch] = shaped * swell * 0.26

    # Very subtle distant coastal foghorn resonance once per 24s loop (at t=10.5s, warm E2+B2)
    horn_dur = 3.8
    hn = int(round(horn_dur * SR))
    ht = np.arange(hn, dtype=np.float64) / SR
    henv = np.sin(np.clip(ht / horn_dur, 0.0, 1.0) * math.pi) ** 1.8
    foghorn = (
        0.70 * np.sin(2.0 * math.pi * 82.41 * ht)
        + 0.38 * np.sin(2.0 * math.pi * 123.47 * ht + 0.5)
        + 0.16 * np.sin(2.0 * math.pi * 164.81 * ht + 1.1)
    ) * henv * 0.09
    circular_add(surf, 10.5, foghorn, pan=-0.35, gain=1.0)

    return apply_circular_reverb(surf, rt60=1.6, wet=0.25, seed=304)


def main():
    jobs = [
        ("stem_harbor_warm.mp3", build_harbor_warm, "72k", 0.78),
        ("stem_cradle_glass.mp3", build_cradle_glass, "64k", 0.72),
        ("stem_storm_tension.mp3", build_storm_tension, "64k", 0.75),
        ("foley_harbor_bed.mp3", build_foley_harbor_bed, "64k", 0.62),
    ]
    total = 0
    for fname, fn, br, pk in jobs:
        out_path = os.path.join(OUT_DIR, fname)
        audio = fn()
        write_mp3(audio, out_path, bitrate=br, target_peak=pk)
        sz = os.path.getsize(out_path)
        total += sz
        print(f"Built {fname}: {sz:,} B ({sz/1024:.1f} KiB) @ {br}")
    print(f"Total studio audio stems: {total:,} B ({total/1024:.1f} KiB)")


if __name__ == "__main__":
    main()
