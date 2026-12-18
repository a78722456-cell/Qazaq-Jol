"""Short, in-memory commands only. Keep the large lesson model off the hot path."""
import re
import time
from threading import Lock

import numpy as np

from giga import BLANK, VOCAB, GigaAM, ROOT, words_from_logits, features

_lock = Lock()
_model = None
# Full utterances only. Common CTC spellings for short isolated words.
FORMS = {
    "солға": r"с[оұуы]л[ғгх]а+|сол",
    "оңға": r"[оұу][ңн][ғгх]а+|оң",
    "ортаға": r"орт[ао]а?[ғгх][аы]+|орта",
    "секір": r"с[еиэі]й?[кгғ][іиыае]?р(?:ші|ши|іп|у)?",
    "алға": r"ал[ғгх]а+(?:\s+[қк]арай)?|жал[ғг]астыр",
    "тоқта": r"то(?:[қк]х?|'?х)та(?:ш[ыа]|й\s*т[ұу]р)?",
}


def match(text):
    text = text.strip(" .!?,").casefold().translate(str.maketrans("acxeiktorgus", "асхеікторгус"))
    text = re.sub(r"(сол|оң)\s*жаққа", r"\1ға", text)
    if re.fullmatch(r"[еэ][ңн]к[еи]й|төмен|т[өо]менге|отыр", text):
        return "еңкей"
    return next((cmd for cmd, pattern in FORMS.items() if re.fullmatch(pattern, text)), None)


def parse_commands(text):
    """A direction can be followed by a jump. Never submit or pause on a suffix."""
    parts = text.split()
    if not parts or len(parts)>3:
        return []
    one = match(text)
    if one:
        return [one]
    joined = match("".join(parts))
    if joined in ACOUSTIC:
        return [joined]
    items = [match(w) for w in parts]
    if None in items:
        return []
    unique = list(dict.fromkeys(items))
    if len(unique)==1 or (len(unique)==2 and "секір" in unique and
                          not {"алға", "тоқта", "еңкей"}.intersection(unique)):
        return unique
    return []


# Position-specific acoustic alternatives. Only movement, never answer or pause.
# Compare the best constrained CTC path with the free path, including blanks.
ACOUSTIC = {
    "солға": ("сs", "оуұыo", "лl", "ғгхg", "аa"),
    "оңға": ("оуұo", "ңнn", "ғгхg", "аa"),
    "ортаға": ("оуo", "рr", "тt", "аa", "ғгхg", "аыa"),
    "секір": ("сs", "еіиэi", "кk", "іиеаыi", "рr"),
}


def acoustic_match(scores):
    # Adjacent positions never contain the same character, so transitions
    # can skip the intervening blank. Reject ambiguous and poor alignments.
    best = scores.max(axis=1)
    costs = []
    for cmd, groups in ACOUSTIC.items():
        path = np.full((2*len(groups)+1, len(scores)), np.inf)
        path[::2] = best-scores[:, BLANK]
        for j, group in enumerate(groups):
            path[2*j+1] = best-scores[:, [VOCAB.index(c) for c in group]].max(axis=1)
        prev = np.full(len(path), np.inf)
        prev[0] = 0
        for frame in path.T:
            cur = prev.copy()
            cur[1:] = np.minimum(cur[1:], prev[:-1])
            cur[3::2] = np.minimum(cur[3::2], prev[1:-2:2])
            prev = cur+frame
        costs.append((float(prev[-2:].min()), cmd))
    costs.sort()
    cost, command = costs[0]
    return command if cost < 3.5 and costs[1][0]-cost > 2.0 else None


def denoise(x):
    # Estimate background from the quietest spectral frames of this burst.
    win = np.hanning(512).astype(np.float32)
    frames = np.lib.stride_tricks.sliding_window_view(np.pad(x, 256), 512)[::128]
    spectrum = np.fft.rfft(frames*win)
    power = np.abs(spectrum)**2
    floor = np.percentile(power, 25, axis=0)
    gain = np.maximum(.04, 1.-2.2*floor / (power+1.e-10))
    filtered = np.fft.irfft(spectrum*gain)*win
    output = np.zeros(len(x)+512, dtype=np.float32)
    for i, frame in enumerate(filtered):
        output[i*128:i*128+512] += frame
    return output[256:-256]/1.5


def non_command(heard):
    # «қолға» and «ортада» are ordinary words, even with the model's
    # common vowel and consonant substitutions. Don't guess a direction.
    return bool(re.fullmatch(r"[қк]ол[ғг]а|орт[ао]да", heard.casefold()))


def decode(audio):
    scores = _model.infer(audio)
    words = words_from_logits(scores, len(audio) / 16000)
    heard = " ".join(w.word for w in words)
    commands = []
    if words and min(w.probability for w in words) >= .45:
        commands = parse_commands(heard)
    if not commands and len(words)==1 and len(heard)>=2 and not non_command(heard):
        choice = acoustic_match(scores)
        if choice:
            commands = [choice]
    return commands, heard


def signature(x):
    # A sequence of short, normalized spectra interpolated to the same duration.
    if len(x)<1600:return None
    x=x.astype(np.float32)
    x-=x.mean()
    peak=np.max(np.abs(x))
    if peak<.001:return None
    x/=peak
    energy=np.mean(np.lib.stride_tricks.sliding_window_view(x,320)[::160]**2,axis=1)
    active=np.flatnonzero(energy>max(energy.max()*.02,np.percentile(energy,10)*3.5))
    if len(active)<10 or active[-1]-active[0]>115:return None
    lo=max(0,active[0]-4)
    hi=min(len(energy),active[-1]+5)
    f=features(x)[0,3:55,lo:hi].T
    f=np.maximum(f,f.max()-12)
    n=24
    pos=np.linspace(0,len(f)-1,n)
    bins=np.arange(len(f))
    cols=f.reshape(len(f),13,4).mean(-1)
    s=np.stack([np.interp(pos,bins,c) for c in cols.T]).T
    s-=s.mean(axis=1,keepdims=True)
    s-=s.mean(axis=0,keepdims=True)*.65
    return np.round(s*24/np.maximum(np.linalg.norm(s,axis=1,keepdims=True),1)).astype(int).ravel().tolist()


def recognize(pcm, fallback, *, skip_retry=None):
    global _model
    start = time.perf_counter()
    commands = []
    heard = ""
    shape = None
    if not (ROOT / "model.int8.onnx").is_file():
        if pcm:
            heard = fallback(pcm.ljust(16000, b"\x00")).get("text", "")
            commands = parse_commands(heard)
    else:
        with _lock:
            if _model is None:
                model = GigaAM(device="cpu")
                model.infer(np.zeros(12000, dtype=np.float32))
                _model = model
            if pcm:
                audio = np.frombuffer(pcm, dtype="<i2").astype(np.float32) / 32768
                audio -= np.mean(audio)
                peak = np.max(np.abs(audio))
                if peak > .001 and np.mean(audio**2) > 1e-8:
                    audio *= min(80., .65/peak)
                    commands, heard = decode(audio)
                    if len(commands)<=1 and len(heard)<=10 and not non_command(heard):
                        shape = signature(audio)
                    # One retry for short, noisy commands. A retry must never
                    # confirm an answer, pause, or override a recognized word.
                    if (not commands and not non_command(heard) and " " not in heard
                            and len(heard)<=8 and len(audio)<22000
                            and not (skip_retry and skip_retry(heard))):
                        retry, _ = decode(denoise(audio))
                        if len(retry)==1 and retry[0] in ACOUSTIC:
                            commands = retry
    inferred = bool(commands and commands != parse_commands(heard))
    return {"command": commands[0] if commands else None, "commands": commands, "inferred": inferred,
            "heard": heard[:35], "shape": shape, "ms": round(1000 * (time.perf_counter() - start))}
