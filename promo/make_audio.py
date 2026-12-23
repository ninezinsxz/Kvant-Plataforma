#!/usr/bin/env python3
"""Build the Kvant promo soundtrack: cinematic pad, whooshes, and Portuguese VO."""

from __future__ import annotations

import math
import subprocess
import wave
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "out"
VO_DIR = Path("/tmp/kvant-vo")
SR = 44100
DURATION = 58.0
VO_CUES = [
    (1.10, "01.mp3"),
    (4.70, "02.mp3"),
    (11.10, "03.mp3"),
    (18.70, "04.mp3"),
    (29.50, "05.mp3"),
    (38.50, "06.mp3"),
    (44.10, "07.mp3"),
    (50.70, "08.mp3"),
]
SCENE_CUTS = [0.0, 4.15, 10.55, 18.15, 28.95, 37.95, 43.55, 49.95]


def write_wav(path: Path, audio: np.ndarray) -> None:
    clipped = np.clip(audio, -1.0, 1.0)
    pcm = (clipped * 32767.0).astype(np.int16)
    with wave.open(str(path), "wb") as handle:
        handle.setnchannels(2)
        handle.setsampwidth(2)
        handle.setframerate(SR)
        handle.writeframes(pcm.tobytes())


def envelope(n: int, attack: float, release: float) -> np.ndarray:
    env = np.ones(n, dtype=np.float64)
    a = min(n, int(attack * SR))
    r = min(n, int(release * SR))
    if a:
        env[:a] = np.linspace(0.0, 1.0, a)
    if r:
        env[-r:] = np.linspace(1.0, 0.0, r)
    return env


def tone(freq: float, n: int, amp: float) -> np.ndarray:
    t = np.arange(n) / SR
    wave_a = np.sin(2 * math.pi * freq * t)
    wave_b = 0.35 * np.sin(2 * math.pi * freq * 2 * t)
    return amp * (wave_a + wave_b)


def make_music() -> np.ndarray:
    n = int(DURATION * SR)
    t = np.arange(n) / SR
    pad = (
        tone(73.42, n, 0.11)
        + tone(110.00, n, 0.08)
        + tone(146.83, n, 0.06)
        + tone(174.61, n, 0.045)
        + tone(220.00, n, 0.03)
    )
    lfo = 0.72 + 0.28 * np.sin(2 * math.pi * 0.07 * t)
    shimmer = 0.018 * np.sin(2 * math.pi * 659.25 * t) * (0.5 + 0.5 * np.sin(2 * math.pi * 0.11 * t))
    pulse = np.zeros(n)
    beat = int(0.92 * SR)
    for start in range(0, n, beat):
        length = min(int(0.18 * SR), n - start)
        tt = np.arange(length) / SR
        pulse[start : start + length] += 0.045 * np.sin(2 * math.pi * 55 * tt) * np.exp(-tt * 14)

    music = (pad * lfo + shimmer + pulse) * envelope(n, 1.6, 2.4)

    whoosh = np.zeros(n)
    for cut in SCENE_CUTS:
        start = int(cut * SR)
        length = min(int(0.55 * SR), n - start)
        noise = np.random.default_rng(int(cut * 100) + 3).normal(0, 1, length)
        tt = np.arange(length) / SR
        sweep = np.sin(2 * math.pi * (180 + 920 * tt) * tt)
        env = np.exp(-tt * 5.5) * np.linspace(0.2, 1.0, length)
        whoosh[start : start + length] += 0.07 * (0.55 * noise + 0.45 * sweep) * env

    mix = music + whoosh
    peak = np.max(np.abs(mix)) or 1.0
    stereo = np.stack([mix, mix * 0.97], axis=1) * (0.55 / peak)
    return stereo


def decode_mp3(path: Path) -> np.ndarray:
    raw = subprocess.check_output(
        ["ffmpeg", "-v", "error", "-i", str(path), "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"]
    )
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)


def make_voice() -> np.ndarray:
    n = int(DURATION * SR)
    voice = np.zeros(n, dtype=np.float64)
    for start, name in VO_CUES:
        clip = decode_mp3(VO_DIR / name)
        i = int(start * SR)
        end = min(n, i + len(clip))
        voice[i:end] += clip[: end - i]
    peak = np.max(np.abs(voice)) or 1.0
    voice = voice * (0.92 / peak)
    return np.stack([voice, voice], axis=1)


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    music = make_music()
    voice = make_voice()
    write_wav(OUT / "music.wav", music)
    write_wav(OUT / "voice.wav", voice)
    ducked = music * 0.28 + voice * 1.0
    peak = np.max(np.abs(ducked)) or 1.0
    write_wav(OUT / "mix.wav", ducked * (0.95 / peak))
    print(f"wrote {OUT / 'mix.wav'}")


if __name__ == "__main__":
    main()
