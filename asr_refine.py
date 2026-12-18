"""Acoustic pre-processing for the Atlas. No reference text, task IDs or history."""
import http.client
import time
from functools import lru_cache
from pathlib import Path
from difflib import SequenceMatcher

import numpy as np

FOLD = str.maketrans("әғқңөұүі","агкноууи")


def pcm16(x):
    return np.clip(np.rint(x*32768), -32768, 32767).astype("<i2").tobytes()


def dynamic_range(audio):
    n = len(audio)//320
    rms = np.sqrt((audio[:n*320].reshape(n, 320)**2).mean(axis=1)+1e-10)
    quiet, loud = np.percentile(rms, [10, 90])
    return 20*np.log10(loud/quiet)


@lru_cache(maxsize=1)
def vocabulary():
    path = Path(__file__).resolve().parent / "qazaq-jol" / "atlas" / "words.txt"
    if not path.exists():
        return set()
    return {line.split()[0] for line in path.read_text(encoding="utf-8-sig").splitlines()
            if line.strip() and not line.startswith("#")}


@lru_cache(maxsize=1)
def folded_words():
    return {w.translate(FOLD) for w in vocabulary()}


def needs_second_pass(first):
    # Revisit weak or ambiguous spellings even in otherwise clear speech.
    # A high-confidence, unambiguous take does not need a second inference.
    for w in first:
        token = w["word"].casefold()
        if w["probability"] < .995:
            return True
        if len(token)>=4 and token not in vocabulary() and token.translate(FOLD) in folded_words():
            return True
    return False


def speech_window(audio):
    """Only trim near-silent outside edges. Retain 40 ms around the speech."""
    threshold = min(.003, .03*float(np.max(np.abs(audio))))
    active = np.flatnonzero(np.abs(audio)>threshold)
    if not len(active):
        return None
    start = max(0, int(active[0])-640)
    end = min(len(audio), int(active[-1])+641)
    if len(audio)-(end-start)<4000 or end-start<8000:
        return None
    return start, end


def preserves_meaning(a, b):
    protected = {"не","нет","жоқ","емес","сол","солға","оң","оңға","налево","направо"}
    def cues(tokens):
        return [w for w in tokens if w in protected or w.startswith(
            ("барма","келме","бұрылма","шықпа","жүрме","өтпе","жетпе","кірме"))]
    return cues(a)==cues(b)


def prefer_window(first, second):
    """Pick a whole acoustic hypothesis. Never manufacture words from the lexicon."""
    a = [w["word"].casefold() for w in first]
    b = [w["word"].casefold() for w in second]
    if not a or a==b or len(b) not in (len(a),len(a)+1) or not preserves_meaning(a,b):
        return False
    # Allow an alternate word boundary, but not a new, unrelated instruction.
    for op,i,j,k,l in SequenceMatcher(None,a,b,autojunk=False).get_opcodes():
        if op in ("insert","delete"):
            return False
        if op=="replace":
            left,right = "".join(a[i:j]), "".join(b[k:l])
            if SequenceMatcher(None,left,right,autojunk=False).ratio()<.58:
                return False
    qa = [w["probability"] for w in first]
    qb = [w["probability"] for w in second]
    if np.mean(qb)>np.mean(qa)+.004 and min(qb)>=min(qa)-.01:
        return True
    if len(a)!=len(b) or min(qb)<.85 or np.mean(qb)<np.mean(qa)-.025:
        return False
    # A tie between two heard forms of a common word, e.g. салем / сәлем.
    # Preserve authentic Russian words and code switching.
    lexicon = vocabulary()
    return all(old not in lexicon and new in lexicon and old.translate(FOLD)==new.translate(FOLD)
               for old,new in zip(a,b) if old!=new)


def offer_alternative(first, second):
    """Expose a single close disagreement for playback and manual review."""
    if len(first) != len(second):
        return
    a = [w["word"].casefold() for w in first]
    b = [w["word"].casefold() for w in second]
    changed = [i for i, pair in enumerate(zip(a, b)) if pair[0] != pair[1]]
    if len(changed) != 1 or not preserves_meaning(a, b):
        return
    i = changed[0]
    if (first[i]["probability"] < .95 and second[i]["probability"] >= .60
            and min(len(a[i]), len(b[i])) >= 3 and b[i].isalpha()
            and SequenceMatcher(None, a[i], b[i], autojunk=False).ratio() >= .70):
        first[i]["alternative"] = second[i]["word"]


def retry_window(audio, result, backend):
    window = speech_window(audio)
    if window is None:
        return result
    start, end = window
    try:
        second = backend(pcm16(audio[start:end]))
    except (OSError,http.client.HTTPException):
        return result
    if not prefer_window(result["words"],second.get("words") or []):
        offer_alternative(result["words"], second.get("words") or [])
        return result
    for w in second["words"]:
        for key in ("start","end"):
            w[key] = round(w[key]+start/16000, 4)
    second["trimmed"] = True
    return second


def prefer_retry(first, second):
    """Avoid replacing a complete phrase with a confident fragment."""
    a = [w["probability"] for w in first]
    b = [w["probability"] for w in second]
    return bool(a and b and .8*len(a) <= len(b) <= 1.25*len(a)
                and min(b)>min(a) and np.mean(b)>np.mean(a)+.035)


def recognize(pcm, backend):
    start = time.perf_counter()
    audio = np.frombuffer(pcm, dtype="<i2").astype(np.float32)/32768
    peak = float(np.max(np.abs(audio)))
    # The worker skips signals below ten PCM units. Rescue very quiet
    # recordings only when the waveform has more than a few isolated ticks.
    boosted = 4/32768 <= peak < .025 and np.count_nonzero(audio) >= len(audio)*.05
    if boosted:
        audio *= min(80., .6/peak)
        pcm = pcm16(audio)
    result = backend(pcm)
    first = result.get("words") or []
    # Limit automatic retry to short, noisy recordings with uncertain words.
    # Avoid a second expensive inference on CPU, or under service pressure.
    if (first and len(audio)<=320000 and result.get("ms",0)<1200
            and min(w["probability"] for w in first)<.80 and dynamic_range(audio)<=21):
        from race_commands import denoise
        try:
            second = backend(pcm16(denoise(audio)))
        except (OSError, http.client.HTTPException):
            second = {}
        if prefer_retry(first, second.get("words", [])) and preserves_meaning(
                [w["word"] for w in first],[w["word"] for w in second["words"]]):
            result = second
            result["filtered"] = True
        else:
            offer_alternative(first, second.get("words") or [])
    elif first and len(audio)<=192000 and result.get("ms",0)<700 and needs_second_pass(first):
        result = retry_window(audio, result, backend)
    words = result.pop("words", []) or []
    # Only expose spans in the actual transcript, with original playback offsets.
    text = result.get("text","")
    at = 0
    spans = []
    for word in words:
        token = word["word"].strip()
        pos = text.find(token, at)
        if not token or pos<0:
            break
        at = pos+len(token)
        if (word["probability"]<.80 or "alternative" in word) and 0<=word["start"]<word["end"]<=len(audio)/16000+.04:
            spans.append(dict(word=token, start=word["start"], end=word["end"],
                              offset=pos, confidence=word["probability"]))
            if "alternative" in word:
                spans[-1]["alternative"] = word["alternative"]
    if spans:
        result["uncertain"] = sorted(spans, key=lambda v:v["confidence"])[:6]
        result["uncertain"].sort(key=lambda v:v["offset"])
    if boosted:
        result["note"] = ("Голос звучит тихо. Для распознавания громкость повышена. "
                          + (result.get("note") or "")).strip()
    result["ms"] = round(1000*(time.perf_counter()-start))
    return result
