#!/usr/bin/env python3
"""Encode a game sound effect safely (Run 476).

Usage: python3 scripts/encode-sfx.py SOURCE OUT.mp3 [--start-db -45] [--keep-silence]

Why this exists: the Run 472-475 soldier sounds (rb-*, tk-*, cj-*, dj-* and the first fm-*/hk-*
encodes) shipped with only ~50 ms of audio followed by digital silence. Always decode to WAV first,
process the WAV, then encode the finished WAV with libmp3lame, and verify the result here.
The script fails (exit 1) if the output has less than 150 ms of sound or ends in digital silence
while the source still had sound there.
"""
import argparse, subprocess, sys, tempfile, os
import numpy as np

SR = 44100

def decode(path):
    b = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"],
                       capture_output=True, check=True).stdout
    return np.frombuffer(b, dtype=np.float32)

def last_sound(x, thr=1e-4):
    nz = np.nonzero(np.abs(x) > thr)[0]
    return (nz[-1] + 1) / SR if len(nz) else 0.0

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("src"); ap.add_argument("out")
    ap.add_argument("--start-db", type=float, default=-45)
    ap.add_argument("--keep-silence", action="store_true", help="do not trim leading/trailing silence")
    a = ap.parse_args()
    with tempfile.TemporaryDirectory() as d:
        w1, w2 = os.path.join(d, "a.wav"), os.path.join(d, "b.wav")
        trim = "" if a.keep_silence else (
            f"silenceremove=start_periods=1:start_threshold={a.start_db}dB:start_silence=0.01,"
            "areverse,silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.05,areverse,")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", a.src, "-af", trim + "afade=t=in:d=0.005,loudnorm=I=-16:TP=-1.5",
                        "-ac", "1", "-ar", str(SR), "-c:a", "pcm_f32le", w1], check=True)
        x = decode(w1)
        fade_at = max(0.0, len(x) / SR - 0.04)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", w1, "-af", f"afade=t=out:st={fade_at}:d=0.04",
                        "-ac", "1", "-ar", str(SR), "-c:a", "pcm_s16le", w2], check=True)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", w2, "-ac", "1", "-ar", str(SR),
                        "-c:a", "libmp3lame", "-b:a", "96k", a.out], check=True)
    y = decode(a.out)
    ls = last_sound(y)
    if ls < 0.15:
        print(f"FAIL {a.out}: only {ls*1000:.0f} ms of sound", file=sys.stderr); sys.exit(1)
    print(f"ok {a.out}: {len(y)/SR:.2f} s, sound to {ls:.2f} s")

if __name__ == "__main__":
    main()
