"""Offline runner check. Synthesizes fresh commands and distractors, never uses a microphone."""
import argparse
import json
from pathlib import Path
import subprocess

import numpy as np

from benchmark_routes import synthesizer
import race_commands as commands


WORDS = ("солға", "оңға", "ортаға", "секір", "алға", "тоқта")
OTHER = """алма қолға алдыңда әлі топта жолда аға досым солай қара алдымен ортақ бол маған
екеу ортада су доп дұрыс сабақ сәлем алаң талға оқы көше қазақша асық сонда ойын ана алты
жасыл ұя тоғыз қызыл күн кітап басқа ауа ағаш бала артқа тұра алда ала тоқсан секунд ауылға
жолға топқа мектеп айна қала кең сары сүт ағам солтүстік ойна жақсы""".split()

# Execute the same matching code as the game, including its calibration checks.
RUN = """
const {training,tests}=JSON.parse(require('node:fs').readFileSync(0,'utf8'))
const profile=raceProfile()
for(const [word,takes] of training){
 const move=profile.moves.includes(word)
 let needed=move?1:2
 for(const shape of takes){
  if(move?profile.remember(word,shape):profile.learnControl(word,shape))needed--
  if(!needed)break
 }
 if(needed)throw Error('Calibration failed for '+word)
}
console.log(JSON.stringify(tests.map(({shape,heard,command,inferred,commands})=>
 commands.length>1 ? commands.join(' ') : profile.match(shape,heard,command,inferred))))
"""


def probe(voice, word, speed=1.0):
    raw = voice(word)
    raw = np.interp(np.arange(0, len(raw), speed), np.arange(len(raw)), raw)
    pcm = np.pad(np.clip(raw * 23000, -32768, 32767).astype("<i2"), (3000, 1920))
    return commands.recognize(pcm.tobytes(), None)


def run(seed):
    if not (commands.ROOT / "model.int8.onnx").is_file():
        raise SystemExit("Local command model is missing")
    enrollment = synthesizer(901)
    training = [(word, [probe(enrollment, word)["shape"] for _ in range(6)]) for word in WORDS]
    rng = np.random.default_rng(seed)
    voice = synthesizer(seed)
    labels = [word for word in [*WORDS, *OTHER] for _ in range(10 if word in WORDS else 2)]
    tests = [probe(voice, word, rng.uniform(.93, 1.08)) for word in labels]
    path = Path(__file__).parent / "qazaq-jol/atlas/voice-commands.js"
    result = subprocess.run(["node", "-e", path.read_text(encoding="utf8") + RUN],
                            input=json.dumps(dict(training=training, tests=tests)).encode(),
                            stdout=subprocess.PIPE)
    if result.returncode:
        raise SystemExit("Profile test failed")
    predictions = json.loads(result.stdout)
    for target in (*WORDS, None):
        group = [(word, pred) for word, pred in zip(labels, predictions)
                 if (word if word in WORDS else None) == target]
        errors = [(word, pred) for word, pred in group if pred != target]
        print(target or "reject", len(group) - len(errors), "/", len(group),
              "wrong actions", [(w, p) for w, p in errors if p])
    print("Warm command processing, median ms", np.median([t["ms"] for t in tests[:60]]))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--seed", type=int, default=32941)
    run(parser.parse_args().seed)
