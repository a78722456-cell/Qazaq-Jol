"""Local GigaAM multilingual CTC. No expected phrases, word list or network in inference."""
import hashlib
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import os
import sys
from types import SimpleNamespace

import numpy as np

ROOT = Path(__file__).resolve().parent / ".models" / "gigaam"
REPO = "fussraider/GigaAM-Multilingual-sherpa-onnx-ctc"
REVISION = "9f5a77e8975211abe8511693accd3a63ee1e9f43"
DIGEST = {
    "model.int8.onnx": "2d94f93ffd4ef58e7899c9de885c25bbbc8c9f1073618868d118a674450ba5f7",
    "large/model.int8.onnx": "6b6f195026b0f90721cd4593c664becf009a71131550b664eec71446ec351c81",
    "model.onnx": "2e1f0ff2020b83c0b9ceb9ff01083c178f7c7683c6b673f1ba3ab42443f9f1b5",
    "large/half.onnx": "c4ed1e738861103e0a2f17ea09e36c177308b63beef38beb43aed7529c7a6e62",
    "large/half.bin": "0bf6b85a8a27f52ee42cbca67277146aa73e43f6f256bbd1e85552ba0dd4b600",
    "LICENSE": "f00de6715714c7a63d08639cdbfaa40224eefc407302614bd19f1a8b98c875aa",
}
VOCAB = " 'abcdefghijklmnopqrstuvwxyzабвгдежзийклмнопрстуфхцчшщъыьэюяёіғқңүұһәө"
BLANK = len(VOCAB)
RATE = 16000
STRIDE = 640  # 4 frames x 10 ms
WINDOW = np.hanning(321)[:-1].astype(np.float32)


def verify(path):
    key = "large/" + path.name if path.parent.name == "large" else path.name
    with path.open("rb") as f:
        if hashlib.file_digest(f, "sha256").hexdigest() != DIGEST[key]:
            raise OSError("Unexpected GigaAM file content: " + path.name)


def install(gpu=False, large=False):
    from huggingface_hub import hf_hub_download
    files = ["large/model.int8.onnx"] if large else ["model.int8.onnx"] + (["model.onnx"] if gpu else [])
    for name in ["LICENSE", *files]:
        path = Path(hf_hub_download(REPO, name, revision=REVISION, local_dir=ROOT))
        verify(path)


def runtime(preference):
    """Keep CUDA wheels separate from the CPU onnxruntime required by Whisper."""
    target = Path(sys.prefix) / "soyle-cuda"
    if preference != "cpu" and target.is_dir():
        if str(target) not in sys.path:
            sys.path.insert(0, str(target))
        if os.name == "nt":
            import ctypes
            from speech import DLL_HANDLES, cuda_available
            if cuda_available():
                fft = target / "nvidia" / "cufft" / "bin"
                if fft.is_dir():
                    DLL_HANDLES.append(os.add_dll_directory(str(fft)))
                    os.environ["PATH"] = str(fft) + os.pathsep + os.environ["PATH"]
                    DLL_HANDLES.append(ctypes.WinDLL("cufft64_11.dll"))
    import onnxruntime
    return onnxruntime


def filters():
    # Triangular HTK filter bank. 320-sample FFT, periodic Hann, no centering.
    hz = 700 * ((1 + 8000 / 700) ** np.linspace(0, 1, 66) - 1)
    slopes = hz[:, None] - np.arange(161) * 50
    widths = np.diff(hz)[:, None]
    return np.maximum(0, np.minimum(-slopes[:-2] / widths[:-1],
                                    slopes[2:] / widths[1:])).astype(np.float32)


MEL = filters()


def features(audio):
    frames = np.lib.stride_tricks.sliding_window_view(audio, 320)[::160]
    power = np.abs(np.fft.rfft(frames * WINDOW)) ** 2
    return np.log(np.clip(MEL @ power.T, 1e-9, 1e9))[None]


def words_from_logits(logits, duration):
    """CTC runs mark approximate character peaks, not phoneme-level alignments."""
    if not len(logits):
        return []
    # A small log prior breaks close acoustic ties for ғ, қ, ң in the
    # multilingual alphabet. Keep original scores for confidence estimates.
    ranked = logits.copy()
    ranked[:, 62:65] += 1.5
    ids = ranked.argmax(axis=-1)
    bounds = np.r_[0, np.flatnonzero(np.diff(ids)) + 1, len(ids)]
    chars, scores, result = [], [], []
    start, end = 0, 0

    def flush():
        if chars:
            result.append(SimpleNamespace(word="".join(chars), start=max(0., start - .04),
                                          end=min(duration, end + .04),
                                          probability=float(np.mean(scores))))
            chars.clear()
            scores.clear()

    for a, b in zip(bounds, bounds[1:]):
        token = ids[a]
        if token == BLANK:
            continue
        if token == 0:
            flush()
            continue
        if not chars:
            start = int(a) * STRIDE / RATE
        end = int(b) * STRIDE / RATE
        chars.append(VOCAB[token])
        scores.append(np.exp(min(0., float(logits[a:b, token].max()))))
    flush()
    # Split overlaps introduced by padding short words.
    for left, right in zip(result, result[1:]):
        if left.end > right.start:
            left.end = right.start = (left.end + right.start) / 2
    return result


class GigaAM:
    name = "gigaam"
    fallback = False

    def __init__(self, large=False, device=None):
        self.vad_pool = None
        self.large = large
        self.preference = device or os.getenv("ASR_DEVICE", "auto")
        if self.preference not in ("auto", "cuda", "cpu"):
            raise ValueError("ASR_DEVICE must be auto, cuda or cpu")
        if large:
            self.name = "gigaam-large"
        gpu_path = ROOT / ("large/half.onnx" if large else "model.onnx")
        if self.preference != "cpu" and gpu_path.is_file():
            try:
                self.load("cuda")
                return
            except (RuntimeError, OSError, ImportError, ValueError):
                if self.preference == "cuda":
                    raise
        elif self.preference == "cuda":
            raise FileNotFoundError(f"Missing GPU model {gpu_path.name}")
        self.load("cpu")

    def load(self, device):
        ort = runtime(device)
        gpu = device == "cuda"
        if gpu and "CUDAExecutionProvider" not in ort.get_available_providers():
            raise RuntimeError("ONNX Runtime CUDA provider unavailable")
        path = ROOT / ("model.onnx" if gpu else "model.int8.onnx")
        if self.large:
            path = ROOT / "large" / ("half.onnx" if gpu else "model.int8.onnx")
            if gpu:
                verify(path.with_name("half.bin"))
        verify(path)
        options = ort.SessionOptions()
        if self.large:
            options.enable_cpu_mem_arena = False
            options.add_session_config_entry("session.disable_prepacking", "1")
        options.log_severity_level = 3
        options.intra_op_num_threads = max(1, min(int(os.getenv("ASR_THREADS", "6")), os.cpu_count() or 1, 12))
        options.inter_op_num_threads = 1
        options.add_session_config_entry("session.intra_op.allow_spinning", "0")
        providers = ["CPUExecutionProvider"]
        if gpu:
            options.enable_mem_pattern = False
            providers.insert(0, ("CUDAExecutionProvider", {
                "device_id": 0, "cudnn_conv_algo_search": "HEURISTIC", "use_tf32": "1",
                "gpu_mem_limit": 2 * 1024 ** 3, "arena_extend_strategy": "kSameAsRequested"
            }))
        try:
            net = ort.InferenceSession(str(path), options, providers=providers)
        except Exception as exc:
            raise RuntimeError("Could not initialize GigaAM") from exc
        if gpu and "CUDAExecutionProvider" not in net.get_providers():
            raise RuntimeError("CUDA failed to initialize")
        self.net = net
        if gpu and self.vad_pool is None:
            self.vad_pool = ThreadPoolExecutor(max_workers=1, thread_name_prefix="soyle-vad")
        self.device = device
        self.precision = ("mixed16" if self.large else "tf32") if gpu else "int8"

    def infer(self, audio):
        x = features(audio)
        inputs = {"features": x, "feature_lengths": np.array([x.shape[-1]], dtype=np.int64)}
        try:
            output, lengths = self.net.run(["log_probs", "encoded_lengths"], inputs)
        except Exception:
            if self.device != "cuda" or self.preference != "auto":
                raise
            self.load("cpu")
            output, lengths = self.net.run(["log_probs", "encoded_lengths"], inputs)
        return output[0, :int(lengths[0])]

    def logits(self, audio):
        # Keep context around both sides of each seam, then collapse CTC once.
        if len(audio) <= 28 * RATE:
            return self.infer(audio)
        pieces = []
        for start in range(0, len(audio), 22 * RATE):
            end = min(start + 22 * RATE, len(audio))
            lo = max(0, start - 2 * RATE)
            hi = min(len(audio), end + 2 * RATE)
            scores = self.infer(audio[lo:hi])
            pieces.append(scores[(start - lo) // STRIDE:(end - lo + STRIDE - 1) // STRIDE])
        return np.concatenate(pieces)

    def warm(self):
        from faster_whisper.vad import get_vad_model
        get_vad_model()
        self.infer(np.zeros(RATE, dtype=np.float32))

    def recognize(self, audio):
        from faster_whisper.vad import get_speech_timestamps
        options = dict(threshold=.32, min_speech_duration_ms=100)
        if getattr(self, "vad_pool", None) is not None and self.device == "cuda":
            # CPU VAD and the GPU operate on the same read-only samples. No text
            # is emitted before VAD has confirmed speech, even on GPU fallback.
            check = self.vad_pool.submit(get_speech_timestamps, audio, **options)
            try:
                scores = self.logits(audio)
            finally:
                present = check.result()
            if not present:
                return []
        else:
            if not get_speech_timestamps(audio, **options):
                return []
            scores = self.logits(audio)
        words = words_from_logits(scores, len(audio) / RATE)
        return [SimpleNamespace(text=" ".join(w.word for w in words),
                                words=words if os.getenv("ASR_WORDS", "1") == "1" else [])]
