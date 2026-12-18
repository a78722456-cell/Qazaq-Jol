"""Local, constrained Kazakh second opinion for short words in the 3D game."""
import json
import os
from pathlib import Path
from threading import Lock
import time
from concurrent.futures import ThreadPoolExecutor

from race_commands import recognize, parse_commands

ROOT = Path(__file__).resolve().parent
MODEL = ROOT / ".models" / "vosk-kz"
COMMANDS = ["солға", "оңға", "ортаға", "секір", "тоқта", "алға", "жалғастыр"]
DOWN = {"еңкей", "төмен", "отыр"}
_lock = Lock()
_model = None
_grammar = None
_disabled = False
_second_opinion = ThreadPoolExecutor(max_workers=1, thread_name_prefix="runner-kz")


def word_from_audio(pcm):
    global _model, _grammar, _disabled
    if _disabled:
        return None
    with _lock:
        try:
            import vosk
            if _model is None:
                if not (MODEL / "am/final.mdl").exists():
                    _disabled = True
                    return None
                vosk.SetLogLevel(-1)
                # All 120 labels have equal status, independent of the current gate.
                text = (ROOT / 'qazaq-jol/runner/words.ts').read_text(encoding='utf8')
                words = [line.split()[0] for line in text.split('`')[1].splitlines()]
                _grammar = json.dumps(COMMANDS + sorted(DOWN) + words + ["[unk]"], ensure_ascii=False)
                # The native Windows loader fails on Cyrillic in absolute paths.
                try:
                    _model = vosk.Model(os.path.relpath(MODEL))
                except Exception:
                    _disabled = True
                    return None
            if not pcm:
                return None
            rec = vosk.KaldiRecognizer(_model, 16000, _grammar)
            rec.SetWords(True)
            rec.AcceptWaveform(pcm)
            result = json.loads(rec.FinalResult()).get("result", [])
            if len(result) == 1 and result[0]["conf"] >= .60 and result[0]["word"] != "[unk]":
                return result[0]["word"], result[0]["conf"]
        except (ImportError, OSError, RuntimeError):
            _disabled = True
    return None


def runner_request(pcm, fallback, gate=False, preview=False):
    started = time.perf_counter()
    # At a gate a confident vocabulary label takes precedence over all
    # commands anyway. No need to run the full command decoder on it.
    checked = word_from_audio(pcm) if gate and pcm else None
    if checked and checked[1] >= .75 and checked[0] not in COMMANDS and checked[0] not in DOWN:
        return dict(command=None, commands=[], inferred=False, shape=None,
                    heard=checked[0], gateWord=checked[0],
                    ms=round((time.perf_counter()-started)*1000))
    opinion = _second_opinion.submit(word_from_audio, pcm) if preview and not gate and pcm else None

    def redundant_retry(heard):
        # A denoised guess can only supply a movement. For an unparsed
        # utterance a confident Vosk crouch always overrides such a guess.
        word, confidence = opinion.result() or (None, 0)
        return confidence >= .75 and word in DOWN and not parse_commands(heard)

    if opinion:
        result = recognize(pcm, fallback, skip_retry=redundant_retry)
    else:
        result = recognize(pcm, fallback)
    if opinion or not pcm or gate or not result["commands"] or result["inferred"] or result["command"] == "алға":
        source = opinion.result() if opinion else checked if gate and pcm else word_from_audio(pcm)
        word, confidence = source or (None, 0)
        if (opinion and confidence >= .90 and word in COMMANDS
                and result["commands"] == [word]
                and (not result["inferred"] or word in ("солға", "оңға", "ортаға", "секір"))):
            result["verifiedCommand"] = True
        if confidence < .75:
            if gate and word and word not in COMMANDS and word not in DOWN:
                result["suggestion"] = word
            word = None
        if word in DOWN and (not result["commands"] or result["inferred"]):
            result.update(command="еңкей", commands=["еңкей"], inferred=False, heard=word)
        elif word and word not in COMMANDS and word not in DOWN:
            # A gate label like «алма» must not accidentally confirm a lane.
            if gate or result["command"] == "алға" or result["inferred"]:
                result.update(command=None, commands=[], inferred=False, shape=None)
                if gate:
                    result["gateWord"] = word
        if opinion and word in DOWN and confidence >= .95 and result["commands"] == ["еңкей"]:
            result["verifiedCommand"] = True
    result["ms"] = round((time.perf_counter() - started) * 1000)
    return result
