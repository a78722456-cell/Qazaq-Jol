"""Measure offline recognition on reviewed audio + TXT pairs, without printing transcripts."""
import math
from pathlib import Path
import re
import time

from rubric import assess
from short_answers import PROMPTS
import speech


def words(text):
    return re.findall(r"\w+", text.casefold())


def distance(ref, hyp):
    row = list(range(len(hyp) + 1))
    for i, a in enumerate(ref, 1):
        new = [i]
        for j, b in enumerate(hyp, 1):
            new.append(min(row[j]+1, new[-1]+1, row[j-1]+(a != b)))
        row = new
    return row[-1]


def timings():
    files = sorted(p for p in Path("private").glob("*")
                   if p.suffix.lower() in {".wav", ".ogg", ".mp3", ".webm", ".m4a", ".flac"})
    if not files:
        raise SystemExit("Put reviewed pairs into private/ (route-01.wav, route-01.txt)")
    from faster_whisper.audio import decode_audio
    import numpy as np
    from rubric import RULES
    samples = []
    for file in files:
        task = file.stem.split("-")[0].lower()
        reference = file.with_suffix(".txt").read_text(encoding="utf-8-sig").strip()
        if "(?)" in reference:
            print(f"{file.name}: unconfirmed word, excluded from WER")
            continue
        if file.stat().st_size > 12_000_000 or not words(reference):
            raise ValueError(file.name)
        audio = decode_audio(str(file), sampling_rate=16000)
        if not 8000 <= len(audio) <= 960000:
            raise ValueError(file.name)
        pcm = np.clip(np.rint(audio * 32768), -32768, 32767).astype("<i2").tobytes()
        samples.append((file.stem, task, reference, pcm))
    if not samples:
        raise SystemExit("No fully reviewed references in private/")
    start = time.perf_counter()
    engine = speech.warmup()
    print(f"{engine['model']} / {engine['device']}, warmup {time.perf_counter()-start:.2f} s")
    times, errors, count, same = [], 0, 0, 0
    cities, same_path, graded = 0, 0, 0
    for name, task, ref, pcm in samples:
        start = time.perf_counter()
        output = speech.recognize(pcm)
        text = output["text"]
        if output.get("device", engine["device"]) != engine["device"]:
            raise RuntimeError("Device changed during measurement")
        seconds = time.perf_counter()-start
        times.append(seconds)
        n, edits = len(words(ref)), distance(words(ref), words(text))
        count += n
        errors += edits
        if task not in RULES and task not in PROMPTS:
            print(f"{name}: {seconds:.2f} s, WER {edits/n:.0%}")
            continue
        graded += 1
        expected, actual = assess(task, ref), assess(task, text)
        matches = expected["kind"] == actual["kind"]
        if "mentions" in expected:
            cities += 1
            wanted = [m["step"] for m in expected["mentions"]]
            heard = [m["step"] for m in actual["mentions"]]
            same_path += int(wanted == heard)
            print(f"{name}: reference {wanted}, recognized {heard}")
        same += int(matches)
        print(f"{name}: {seconds:.2f} s, WER {edits/n:.0%}, same rule: {matches}")
    times.sort()
    print(f"n={len(times)}, WER={errors/count:.1%}")
    if graded:
        print(f"Same rule: {same}/{graded}")
    if cities:
        print(f"Same landmark sequence: {same_path}/{cities}")
    for p in (.5, .95):
        print(f"p{p*100:.0f}: {times[math.ceil(p*len(times))-1]:.2f} s")


if __name__ == "__main__":
    timings()
