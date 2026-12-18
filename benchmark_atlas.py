"""Offline before/after WER on local, consented clips or cached FLEURS.

No audio or transcripts are written. The optional noise probe uses a fixed seed.
Use on an idle GPU. Run: python benchmark_atlas.py --set private --condition noise
"""
import argparse
import os
from pathlib import Path
import statistics

import numpy as np

from asr_refine import pcm16, recognize
from measure import words, distance
import speech


def samples(group):
    from faster_whisper.audio import decode_audio
    if group == "private":
        for file in sorted(Path("private").glob("*.wav")):
            ref = file.with_suffix(".txt").read_text(encoding="utf-8-sig").strip()
            if "(?)" not in ref and words(ref):
                yield ref, decode_audio(str(file))
    else:
        root = Path("tmp") / group
        refs = {r[1]: r[3] for s in (root/"test.tsv").read_text(encoding="utf8").splitlines()
                if len(r := s.split("\t")) >= 4}
        for name in sorted((root/"manifest.txt").read_text().splitlines()):
            yield refs[name], decode_audio(str(root/name))


def benchmark(group, condition, engine):
    rng = np.random.default_rng(20261217)
    times = []
    total = before = after = 0
    for ref, audio in samples(group):
        if condition == "quiet":
            audio *= .003
        elif condition in {"noise", "strong"}:
            db = 12 if condition == "noise" else 0
            noise = rng.standard_normal(len(audio), dtype=np.float32)
            audio += noise * np.sqrt(np.mean(audio**2) / np.mean(noise**2)) * 10**(-db/20)
        pcm = pcm16(audio)
        row = recognize(pcm, engine)
        baseline = engine(pcm)
        times.append(row["ms"])
        reference = words(ref)
        total += len(reference)
        before += distance(reference, words(baseline["text"]))
        after += distance(reference, words(row["text"]))
    if not total:
        raise ValueError("No labeled recordings")
    print(f"{group} {condition} samples={len(times)} words={total} "
          f"before={before} ({before/total:.2%}) after={after} ({after/total:.2%}) "
          f"new median={statistics.median(times)} ms")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--set", choices=("private", "fleurs", "holdout", "audit"), default="private")
    parser.add_argument("--condition", choices=("clean", "quiet", "noise", "strong"), default="clean")
    args = parser.parse_args()
    os.environ.setdefault("ASR_MODEL", "gigaam-large")
    print(speech.warmup())
    benchmark(args.set, args.condition, speech.recognize)
