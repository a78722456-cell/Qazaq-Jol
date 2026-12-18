"""Summarize matched benchmark_kk runs without copying any speech or transcripts."""
from pathlib import Path
import csv
import json
import re
from statistics import median

ROOT = Path("tmp")
GROUPS = (
    ("audit100", "audit-clean", 100),
    ("dev50", "holdout-clean", 50),
    ("test20", "fleurs-clean", 20),
    ("noise20", "fleurs-noise", 20),
)


def read_results(prefix, n, engine):
    path = ROOT / f"{prefix}-{engine}-n{n}.jsonl"
    # Retain the original measured Whisper baseline on the first 20 files.
    if not path.is_file() and prefix == "fleurs-clean" and engine.startswith("kk-turbo-"):
        path = ROOT / "kk-turbo-cuda-beam1.jsonl"
    rows = [json.loads(line) for line in path.read_text(encoding="utf8").splitlines()]
    if len(rows) != n or len({r["file"] for r in rows}) != n:
        raise ValueError(f"Incomplete or duplicate data in {path}")
    return {r["file"]: r for r in rows}


def comparison():
    table = []
    for name, prefix, n in GROUPS:
        before = read_results(prefix, n, "kk-turbo-cuda-int8_float16-beam1")
        after = read_results(prefix, n, "gigaam-cuda-tf32-kk")
        large = read_results(prefix, n, "gigaam-large-cuda-mixed16-kk")
        if before.keys() != after.keys() or before.keys() != large.keys():
            raise ValueError(f"Different files for {name}")
        for file in sorted(before):
            a, b, c = before[file], after[file], large[file]
            if any(not a[key] == b[key] == c[key] for key in ("ref", "num", "duration")):
                raise ValueError(f"Different reference or duration for {file}")
            table.append([name, file, a["duration"], a["num"], int(bool(re.search(r"\d", a["ref"]))),
                          a["edits"], round(a["time"], 6), b["edits"], round(b["time"], 6),
                          c["edits"], round(c["time"], 6)])
        for model, rows in (("Whisper", before), ("GigaAM", after), ("Large", large)):
            errors = sum(r["edits"] for r in rows.values())
            count = sum(r["num"] for r in rows.values())
            times = sorted(r["time"] for r in rows.values())
            print(f"{name} {model}: {errors}/{count} WER={errors/count:.2%}, "
                  f"median={median(times)*1000:.1f}ms, p95={times[(95*n-1)//100]*1000:.1f}ms")
    with Path("asr-comparison.csv").open("w", newline="", encoding="utf8") as out:
        writer = csv.writer(out)
        writer.writerow(["set", "file", "duration_s", "words", "ref_contains_digits",
                         "whisper_edits", "whisper_s", "gigaam_edits", "gigaam_s", "large_edits", "large_s"])
        writer.writerows(table)


if __name__ == "__main__":
    comparison()
