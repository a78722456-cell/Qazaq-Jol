"""Reproducible development comparison on the first 20 test WAVs of FLEURS kk_kz."""
import argparse
import json
import math
from pathlib import Path
import statistics
import tarfile
import time

import httpx
import numpy as np

import speech
from measure import distance, words

SOURCE = "https://huggingface.co/datasets/google/fleurs/resolve/70bb2e84b976b7e960aa89f1c648e09c59f894dd/data/kk_kz/"
ROOT = Path("tmp/fleurs")
COUNT = 20


def fetch():
    ROOT.mkdir(exist_ok=True, parents=True)
    with httpx.Client(follow_redirects=True, timeout=60) as client:
        labels = client.get(SOURCE + "test.tsv")
        labels.raise_for_status()
        (ROOT / "test.tsv").write_bytes(labels.content)
        names = []
        with client.stream("GET", SOURCE + "audio/test.tar.gz") as response:
            response.raise_for_status()

            class Chunks:
                chunks = response.iter_bytes(chunk_size=16384)

                def read(self, n):
                    return next(self.chunks, b"")

            with tarfile.open(fileobj=Chunks(), mode="r|gz", bufsize=16384) as archive:
                for item in archive:
                    name = Path(item.name).name
                    if not item.isfile() or not name.endswith(".wav"):
                        continue
                    if not name[:-4].isdigit() or item.size > 4_000_000:
                        raise ValueError("Unexpected archive member")
                    (ROOT / name).write_bytes(archive.extractfile(item).read())
                    names.append(name)
                    if len(names) == COUNT:
                        break
        if len(names) != COUNT:
            raise ValueError("Incomplete sample")
        (ROOT / "manifest.txt").write_text("\n".join(names), encoding="utf8")


def baseline():
    from faster_whisper import WhisperModel
    net = WhisperModel("base", device="cpu", compute_type="int8", cpu_threads=4, local_files_only=True)

    def run(audio):
        segments, _ = net.transcribe(audio, language="kk", beam_size=1, vad_filter=True,
                                     condition_on_previous_text=False)
        return " ".join(s.text.strip() for s in segments).strip()

    return run


def report(rows):
    secs = [r["time"] for r in rows]
    n, total = len(rows), sum(r["num"] for r in rows)
    errors = sum(r["edits"] for r in rows)
    print(f"n={n}, audio={sum(r['duration'] for r in rows):.2f}s, WER={errors}/{total} ({errors/total:.2%}), "
          f"median={statistics.median(secs):.3f}s, p95={sorted(secs)[math.ceil(n*.95)-1]:.3f}s, "
          f"RTF={sum(secs)/sum(r['duration'] for r in rows):.3f}")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--fetch", action="store_true")
    parser.add_argument("--baseline", action="store_true")
    parser.add_argument("--limit", type=int)
    split = parser.add_mutually_exclusive_group()
    split.add_argument("--holdout", action="store_true")
    split.add_argument("--audit", action="store_true")
    parser.add_argument("--condition", choices=("clean", "quiet", "noise"), default="clean")
    args = parser.parse_args()
    if args.fetch:
        fetch()
    root = ROOT.parent / "audit" if args.audit else ROOT.parent / "holdout" if args.holdout else ROOT
    manifest = root / "manifest.txt"
    if not manifest.is_file():
        raise SystemExit("Run with --fetch to download a small subset of FLEURS.")
    files = sorted(manifest.read_text(encoding="utf8").splitlines())[:args.limit]
    refs = {r[1]:r[3] for s in (root/"test.tsv").read_text(encoding="utf8").splitlines()
            if len(r:=s.split("\t")) >= 4}
    from faster_whisper.audio import decode_audio
    start = time.perf_counter()
    if args.baseline:
        mode = "baseline"
        run = baseline()
    else:
        engine = speech.model()
        if engine.fallback:
            raise SystemExit("Missing kk-turbo. Run speech.py first.")
        engine.warm()
        decoder = "kk" if engine.name.startswith("gigaam") else f"beam{speech.beam_size()}"
        mode = f"{engine.name}-{engine.device}-{engine.precision}-{decoder}"
        if not all(ch.isalnum() or ch in '-_' for ch in mode):
            raise ValueError("Use a registered ASR model for benchmarking.")
        def run(audio):
            pcm = np.clip(np.rint(audio * 32768), -32768, 32767).astype("<i2").tobytes()
            result = speech.recognize(pcm)
            if result.get("device") != engine.device or not mode.startswith(engine.name+'-'+engine.device):
                raise RuntimeError("Recognition device changed or no ASR result")
            return result["text"]
    print(f"{mode}, load={time.perf_counter()-start:.2f}s", flush=True)
    rows = []
    rng = np.random.default_rng(20261217)
    output = ROOT.parent / f"{root.name}-{args.condition}-{mode}-n{len(files)}.jsonl"
    with output.open("w", encoding="utf8") as out:
        for name in files:
            audio = decode_audio(str(root/name))
            if args.condition == "quiet":
                audio *= 0.025
            elif args.condition == "noise":
                # Additive white noise at 12 dB over the full utterance.
                noise = rng.standard_normal(len(audio), dtype=np.float32)
                audio += noise * np.sqrt(np.mean(audio**2) / np.mean(noise**2)) * 10**(-12/20)
            start = time.perf_counter()
            text = run(audio)
            elapsed = time.perf_counter()-start
            ref = refs[name]
            row = dict(file=name, duration=len(audio)/16000, ref=ref, text=text, time=elapsed,
                       edits=distance(words(ref),words(text)), num=len(words(ref)))
            rows.append(row)
            print(json.dumps(row, ensure_ascii=False),file=out,flush=True)
            print(name, row["edits"], row["num"], round(elapsed,2), flush=True)
    report(rows)


if __name__ == "__main__":
    main()
