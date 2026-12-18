"""Opt-in integration check against the real app, local model and FLEURS subset."""
from pathlib import Path
import json
import os
import subprocess
import time
import statistics

import httpx
import numpy as np
from faster_whisper.audio import decode_audio
from measure import words, distance


def main():
    root = Path("tmp/fleurs")
    labels = {r[1]:r[3] for s in (root/"test.tsv").read_text(encoding="utf8").splitlines()
              if len(r:=s.split("\t")) >= 4}
    clips = sorted((root/"manifest.txt").read_text().splitlines())
    audio = {n:decode_audio(str(root/n)) for n in clips}
    target = Path(os.getenv("CARGO_TARGET_DIR", "target"))
    exe = target / "release" / ("soyle.exe" if os.name == "nt" else "soyle")
    env = dict(os.environ, SOYLE_PORT="0", SOYLE_COURSE="standard", ASR_PRELOAD="1")
    env.pop("GEMINI_API_KEY", None)
    proc = subprocess.Popen([str(exe)], env=env, text=True, stdout=subprocess.PIPE)
    try:
        url = proc.stdout.readline().strip()
        assert url.startswith("http://127.0.0.1:") and proc.stdout.readline()
        with httpx.Client(base_url=url, trust_env=False, timeout=180) as client:
            def run(name, samples, ref, expected_voice=True):
                pcm = np.clip(np.rint(samples*32768), -32768, 32767).astype("<i2").tobytes()
                t = time.perf_counter()
                response = client.post("/api/audio?task=route", content=pcm,
                    headers={"Content-Type":"application/octet-stream", "X-Soyle":"1"})
                response.raise_for_status()
                data = response.json()
                ms = round((time.perf_counter()-t)*1000)
                if expected_voice:
                    assert data["text"] and data["words"] and data["draft"], name
                    assert all(0<=w["start"]<=w["end"]<=len(samples)/16000+.01 for w in data["words"])
                    assert all(0<=w["probability"]<=1 for w in data["words"])
                else:
                    assert data["text"] == "" and not data["words"], name
                errors = distance(words(ref), words(data["text"]))
                print(name, data.get("model"), data.get("device"), f"{ms}ms HTTP",
                      f"{errors}/{len(words(ref))} edits", flush=True)
                return ms, errors

            ref = labels[clips[0]]
            first = audio[clips[0]]
            run("immediate", first, ref)
            run("quiet", first*.025, ref)
            run("silence", np.zeros(16000), "", False)
            run("noise", np.random.default_rng(7).normal(0,.05,16000*5), "", False)
            run("tone", np.sin(np.arange(16000*4)*440*np.pi/8000)*.2, "", False)
            timings = [run(n, audio[n], labels[n]) for n in clips]
            selected = [clips[i] for i in (0, 6, 11, 7)]
            track = np.concatenate([np.r_[audio[n],np.zeros(3200)] for n in selected])
            assert len(track) <= 960000
            run("minute", np.pad(track,(0,960000-len(track))), " ".join(labels[n] for n in selected))
            print("HTTP median", statistics.median(t for t,_ in timings),
                  "p95", sorted(t for t,_ in timings)[18], "errors", sum(e for _,e in timings))
    finally:
        proc.terminate()
        proc.wait(timeout=10)
        proc.stdout.close()


if __name__ == "__main__":
    main()

