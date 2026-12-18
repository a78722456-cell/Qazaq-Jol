"""Offline Kazakh ASR. Only the explicit setup command can fetch model weights."""
import os
from functools import lru_cache
from pathlib import Path
import sys

import numpy as np

RATE = 16000
MAX_BYTES = 60 * RATE * 2
REPO = "globalizator/gzwhisper-kazakh-ct2-int8"
REVISION = "c9d2052f428c4b12247f766aef29bd93452a1bda"
DLL_HANDLES = []


def weights(download=False):
    from huggingface_hub import snapshot_download
    path = Path(snapshot_download(REPO, revision=REVISION, local_files_only=not download))
    for name in ("model.bin", "config.json", "tokenizer.json", "preprocessor_config.json", "vocabulary.json"):
        if not (path / name).is_file():
            raise FileNotFoundError(name)
    return str(path)


@lru_cache(maxsize=1)
def cuda_available():
    if os.name == "nt":
        import ctypes
        root = Path(sys.prefix) / "Lib/site-packages/nvidia"
        for folder in root.glob("*/bin"):
            DLL_HANDLES.append(os.add_dll_directory(str(folder)))
            os.environ["PATH"] = str(folder) + os.pathsep + os.environ["PATH"]
        try:
            for lib in ("cublas64_12.dll", "cudnn64_9.dll"):
                DLL_HANDLES.append(ctypes.WinDLL(lib))
        except OSError:
            return False
    import ctranslate2
    return ctranslate2.get_cuda_device_count() > 0


class Recognizer:
    def __init__(self):
        self.name = os.getenv("ASR_MODEL", "kk-turbo")
        if self.name == "auto":
            self.name = "kk-turbo"
        self.fallback = False
        self.source = self.name
        if self.name == "kk-turbo":
            try:
                self.source = weights()
            except OSError:
                self.source = self.name = "base"
                self.fallback = True
        self.preference = os.getenv("ASR_DEVICE", "auto")
        if self.preference not in ("auto", "cpu", "cuda"):
            raise ValueError("ASR_DEVICE must be auto, cpu or cuda")
        cuda = self.preference != "cpu" and cuda_available()
        if self.preference == "cuda" and not cuda:
            raise RuntimeError("CUDA not available")
        try:
            self.load("cuda" if cuda else "cpu")
        except (RuntimeError, OSError):
            if not cuda or self.preference != "auto":
                raise
            self.load("cpu")

    def load(self, device):
        from faster_whisper import WhisperModel
        self.device = device
        precision = os.getenv("ASR_COMPUTE", "int8_float16") if device == "cuda" else "int8"
        if precision not in ("int8", "int8_float16", "float16"):
            raise ValueError("Unknown Whisper precision")
        self.precision = precision
        self.net = WhisperModel(self.source, device=device, cpu_threads=4,
                                compute_type=precision,
                                local_files_only=True)

    def warm(self):
        # Silence through the regular VAD would skip both the encoder and decoder.
        from faster_whisper.vad import get_vad_model
        get_vad_model()
        if self.device == "cuda":
            segments, _ = self.net.transcribe(
                np.zeros(RATE, dtype=np.float32), language="kk", beam_size=1,
                temperature=0., vad_filter=False, max_new_tokens=4,
            )
            list(segments)

    def decode(self, audio):
        # Do not seed expected names. An omitted landmark is a learning signal.
        beam = beam_size()
        if not 1 <= beam <= 5:
            raise ValueError("ASR_BEAM must be in 1..5")
        chunks, _ = self.net.transcribe(
            audio, language="kk", task="transcribe", beam_size=beam, temperature=0.0,
            vad_filter=True, vad_parameters=dict(threshold=0.38, min_speech_duration_ms=120,
                min_silence_duration_ms=650, speech_pad_ms=320, max_speech_duration_s=26),
            condition_on_previous_text=False, word_timestamps=os.getenv(
                "ASR_WORDS", "1" if self.device == "cuda" else "0") == "1",
        )
        return list(chunks)

    def recognize(self, audio):
        try:
            return self.decode(audio)
        except (RuntimeError, OSError):
            if self.device != "cuda" or self.preference != "auto":
                raise
            del self.net
            self.load("cpu")
            return self.decode(audio)


def beam_size():
    return int(os.getenv("ASR_BEAM", "1"))


@lru_cache(maxsize=1)
def model():
    if os.getenv("ASR_MODEL") == "gigaam-large":
        from giga import GigaAM
        return GigaAM(large=True)
    if os.getenv("ASR_MODEL", "auto") in ("gigaam", "auto"):
        from giga import GigaAM, ROOT
        if os.getenv("ASR_MODEL") == "gigaam":
            return GigaAM()
        if (ROOT / "model.int8.onnx").is_file():
            try:
                return GigaAM()
            except (OSError, RuntimeError, ImportError):
                print("GigaAM unavailable. Trying cached Whisper.", file=sys.stderr)
    return Recognizer()


def warmup():
    engine = model()
    engine.warm()
    return {"model": engine.name, "device": engine.device}


def recognize(pcm: bytes) -> dict:
    if not RATE <= len(pcm) <= MAX_BYTES or len(pcm) % 2:
        raise ValueError("Expected 0.5–60 seconds of mono PCM16LE")
    audio = np.frombuffer(pcm, dtype="<i2").astype(np.float32) / 32768
    empty = {"text": "", "words": [], "note": "Речь не распознана. Введи услышанное или запиши ещё раз."}
    peak = float(np.max(np.abs(audio)))
    if peak < 0.0003:
        return empty
    clipped = np.mean(np.abs(audio) >= 0.999) > 0.01
    if peak < 0.2:
        audio *= min(8.0, 0.7 / peak)
    engine = model()
    segments = engine.recognize(audio)
    text = " ".join(s.text.strip() for s in segments if s.text.strip())
    info = {"model": engine.name, "device": engine.device}
    if not text:
        return {**empty, **info}
    words = [{"word": word.word.strip(), "start": round(word.start, 2),
              "end": round(word.end, 2), "probability": round(word.probability, 3)}
             for seg in segments for word in (seg.words or []) if word.word.strip()]
    notes = []
    if engine.fallback:
        notes.append("Работает резервная модель base. Проверь текст особенно внимательно.")
    if clipped:
        notes.append("Микрофон перегружен. Попробуй говорить чуть дальше от него.")
    if any(w["probability"] < 0.45 for w in words):
        notes.append("Есть неуверенно распознанные слова. Сверь текст с записью.")
    return {**info, "text": text, "words": words, "note": " ".join(notes)}


def transcribe(pcm: bytes) -> str:
    return recognize(pcm)["text"]


if __name__ == "__main__":
    name = os.getenv("ASR_MODEL", "auto")
    if name in ("gigaam", "gigaam-large", "auto"):
        import giga
        giga.install(os.getenv("ASR_DEVICE") == "cuda", large=name == "gigaam-large")
    elif name == "kk-turbo":
        weights(download=True)
    else:
        from faster_whisper.utils import download_model
        download_model(name)
    engine = model()
    print(f"ASR ready: {engine.name} / {engine.device}")
