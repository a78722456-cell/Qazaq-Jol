"""Independent synthetic route probes. Use 'generate' first, then 'run --name NAME'.

All generated artifacts stay under tmp/routes. No network access is needed.
Only 'run' imports the recognizer. It receives PCM alone, never a task or a hint.
"""
import argparse
from collections import Counter
import json
from pathlib import Path
import re
from statistics import median
import sys
import time
import wave

sys.dont_write_bytecode = True
from journey import trace
from rubric import RULES, assess

ROOT = Path(__file__).resolve().parent / "tmp/routes"
REPO = "davron112/mms-tts-kaz-onnx"
REVISION = "5be0178257682cef96e5f32dfbab027a4c3d8ef6"
RATE = 16_000
SEED = 901

# Matched scenarios for each mission. The duplicate second stop tests whether
# the transcript preserves a repeated landmark, not just its presence.
SCENARIOS = {
    "full": [1, 2, 3],
    "omission": [1, 3],
    "inversion": [1, 3, 2],
    "repeat": [1, 2, 2, 3],
}
TEXTS = {
    "route": {
        "full": "Әуелі мектептен шығамыз. Сосын саябаққа дейін жаяу жүреміз. Оңға бұрылсақ кітапханаға жетеміз.",
        "omission": "Алдымен мектептен сыртқа шық. Сосын тура жүр де оңға бұрыл. Кітапханаға тез жетесің.",
        "inversion": "Әуелі мектептен шықтым. Содан кейін кітапханаға кірдім. Соңында саябаққа қарай жүрдім.",
        "repeat": "Алдымен мектептен шық. Сосын саябаққа бар. Саябақтың жанынан оңға бұрылып кітапханаға жет.",
    },
    "almaty": {
        "full": "Әуелі Республика сарайына келеміз. Сосын аспалы жолға мінеміз. Көктөбеге бірге көтерілеміз.",
        "omission": "Алдымен Республика сарайының алдына кел. Содан кейін Көктөбеге қарай жүр.",
        "inversion": "Әуелі Республика сарайына бардық. Сосын Көктөбеге көтерілдік. Соңында аспалы жолға отырдық.",
        "repeat": "Республика сарайынан шықтым. Аспалы жолға міндім. Аспалы жолмен Көктөбеге жеттім.",
    },
    "astana": {
        "full": "Алдымен Хан Шатырдан шығайық. Сосын Нұржолмен жаяу жүрейік. Соңында Бәйтерекке барайық.",
        "omission": "Әуелі Хан Шатырдан шықтық. Сосын Бәйтерекке жетіп суретке түстік.",
        "inversion": "Алдымен Хан Шатырдан серуенді бастадық. Сосын Бәйтеректі көрдік. Нұржолмен кешке жүрдік.",
        "repeat": "Хан Шатырдан шығып Нұржолға бар. Нұржолмен жүрсең Бәйтеректі көресің.",
    },
    "atyrau": {
        "full": "Әуелі Жайықтың жағасына бардым. Сосын көпірден жаяу өттім. Арғы беттен биік үйлерді көрдім.",
        "omission": "Алдымен Жайыққа жеттік. Содан кейін екінші жағадан достарымызды көрдік.",
        "inversion": "Әуелі Жайыққа келдім. Сосын екінші жағадан қаланы тамашаладым. Көпірден кейін өттім.",
        "repeat": "Жайыққа бардық. Көпірге жақындадық. Көпірден өтіп арғы жағадан саябақты көрдік.",
    },
}


def landmarks(task, text):
    """Literal mentions for ASR metrics. Scoring is measured separately."""
    if task != "route":
        return [m["step"] for m in trace(task, text)]
    matches = [(m.start(), step) for step, pattern in enumerate(RULES[task][0], 1)
               for m in re.finditer(r"\b(?:" + pattern + r")\w*", text, re.I)]
    return [step for _, step in sorted(matches)]


def save(path, data):
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf8")


def synthesizer(seed=SEED):
    from huggingface_hub.constants import HF_HUB_CACHE
    import numpy as np
    import onnxruntime as ort

    cache = Path(HF_HUB_CACHE) / ("models--" + REPO.replace("/", "--")) / "snapshots" / REVISION
    vocab = json.loads((cache / "vocab.json").read_text(encoding="utf8"))
    config = json.loads((cache / "config.json").read_text(encoding="utf8"))
    if config["sampling_rate"] != RATE:
        raise ValueError("Unexpected TTS sample rate")
    ort.set_seed(seed)
    options = ort.SessionOptions()
    options.intra_op_num_threads = 3
    model = ort.InferenceSession(str(cache / "onnx/model.onnx"), options,
                                 providers=["CPUExecutionProvider"])

    def sentence(text):
        ids = [0]
        for char in text.casefold():
            ids.extend([vocab[char], 0])
        inputs = np.array([ids], dtype="int64")
        return model.run(["waveform"], {"input_ids": inputs,
                                        "attention_mask": np.ones_like(inputs)})[0].flatten()

    return sentence


def generate():
    import numpy as np
    sentence = synthesizer()
    ROOT.mkdir(parents=True, exist_ok=True)
    entries = []
    for task, examples in TEXTS.items():
        for scenario, ref in examples.items():
            name = f"{task}-{scenario}.wav"
            expected = SCENARIOS[scenario]
            if landmarks(task, ref) != expected:
                raise ValueError(f"Review reference steps for {name}")
            audio = np.concatenate([np.concatenate([np.zeros(3600), sentence(part.strip()), np.zeros(3000)])
                                    for part in ref.split(".") if part.strip()])
            if not (RATE // 2 <= len(audio) <= 60 * RATE and np.isfinite(audio).all()
                    and np.max(np.abs(audio)) > .001):
                raise ValueError(f"Invalid waveform for {name}")
            pcm = np.clip(np.rint(audio * 32767), -32768, 32767).astype("<i2").tobytes()
            with wave.open(str(ROOT / name), "wb") as stream:
                stream.setparams((1, 2, RATE, 0, "NONE", "NONE"))
                stream.writeframes(pcm)
            entries.append(dict(file=name, task=task, scenario=scenario, text=ref, steps=expected,
                                kind=assess(task, ref)["kind"], seconds=len(audio) / RATE))
            print(name, entries[-1]["kind"], flush=True)
    save(ROOT / "references.json", dict(synthetic=True, model=REPO, revision=REVISION,
                                       seed=SEED, rate=RATE, samples=entries))
    print(f"Generated {len(entries)} synthetic clips, {sum(r['seconds'] for r in entries):.2f} s")


def evaluate(row, transcript, elapsed):
    from measure import distance, words

    wanted, heard = row["steps"], landmarks(row["task"], transcript)
    ref = words(row["text"])
    actual = assess(row["task"], transcript)["kind"]
    # A pure swap is an ordering error. It does not insert or delete an item.
    missing = sorted((Counter(wanted) - Counter(heard)).elements())
    extra = sorted((Counter(heard) - Counter(wanted)).elements())
    return dict(file=row["file"], text=transcript, seconds=elapsed, words=len(ref),
                errors=distance(ref, words(transcript)), wanted=wanted, heard=heard,
                missing=missing, extra=extra, expected_kind=row["kind"], kind=actual)


def summarize(items):
    errors = sum(r["errors"] for r in items)
    tokens = sum(r["words"] for r in items)
    omissions = [r for r in items if 2 not in r["wanted"]]
    return dict(n=len(items), words=tokens, errors=errors, wer=errors/tokens,
                exact_sequence=sum(r["wanted"] == r["heard"] for r in items),
                total_mentions=sum(len(r["wanted"]) for r in items),
                missed=sum(len(r["missing"]) for r in items),
                added=sum(len(r["extra"]) for r in items),
                omitted_stop_cases=len(omissions),
                invented_stop_cases=sum(2 in r["heard"] for r in omissions),
                same_kind=sum(r["expected_kind"] == r["kind"] for r in items),
                median_s=median(r["seconds"] for r in items))


def run(tag):
    import speech

    if not re.fullmatch("[a-zA-Z0-9_-]{1,60}", tag):
        raise SystemExit("Use a short alphanumeric tag with optional '-' or '_'.")
    rows = json.loads((ROOT / "references.json").read_text(encoding="utf8"))["samples"]
    start = time.perf_counter()
    engine = speech.warmup()
    load = time.perf_counter() - start
    print(engine, f"warmup {load:.2f} s", flush=True)
    results = []
    for row in rows:
        with wave.open(str(ROOT / row["file"])) as wav:
            if wav.getparams()[:3] != (1, 2, RATE):
                raise ValueError(row["file"])
            pcm = wav.readframes(wav.getnframes())
        start = time.perf_counter()
        out = speech.recognize(pcm)
        elapsed = time.perf_counter() - start
        if any(out.get(k, engine[k]) != engine[k] for k in ("device", "model")):
            raise RuntimeError("ASR model/device changed during run")
        item = evaluate(row, out["text"], elapsed)
        results.append(item)
        print(item["file"], item["wanted"], item["heard"], item["kind"], round(elapsed, 3), flush=True)
    summary = summarize(results)
    print(json.dumps(summary, indent=2))
    save(ROOT / f"result-{tag}.json", dict(synthetic=True, engine=engine, warmup_s=load,
                                          summary=summary, results=results))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("generate", help="Use local cached MMS TTS on CPU only")
    commands.add_parser("run", help="Measure current ASR settings").add_argument("--name", default="default")
    args = parser.parse_args()
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf8")
    if args.command == "generate":
        generate()
    else:
        run(args.name)
