"""GigaAM contract tests. No ONNX session, downloaded weights, VAD or GPU."""
import sys
from types import ModuleType, SimpleNamespace

import numpy as np
import pytest

import giga


def peaks(symbols):
    """Make one log-probability peak per frame. Underscore means CTC blank."""
    ids = [giga.BLANK if c == "_" else giga.VOCAB.index(c) for c in symbols]
    result = np.full((len(ids), giga.BLANK + 1), -24, dtype=np.float32)
    if ids:
        result[np.arange(len(ids)), ids] = np.log(0.9)
    return result


@pytest.mark.parametrize(("frames", "expected"), [
    ("", []),
    ("_____  __", []),
    ("___ааалллмммааа  ___", ["алма"]),
    ("а_а  _а__", ["аа", "а"]),
    ("___ққ_аа__з_а_қ_ш_а_", ["қазақша"]),
    ("әғқңөұүһі", ["әғқңөұүһі"]),
    ("сәлем    ә_лем", ["сәлем", "әлем"]),
])
def test_ctc_collapses_runs_and_preserves_blank_separated_letters(frames, expected):
    words = giga.words_from_logits(peaks(frames), 1.0)
    assert [w.word for w in words] == expected
    assert all(w.probability == pytest.approx(0.9) for w in words)


def test_decoder_uses_exported_kazakh_token_ids():
    logits = np.full((9, 71), -25.0, dtype=np.float32)
    logits[np.arange(9), np.arange(61, 70)] = 0
    assert [w.word for w in giga.words_from_logits(logits, .36)] == ["іғқңүұһәө"]


def test_padded_word_times_are_monotonic_and_clipped_to_duration():
    words = giga.words_from_logits(peaks("а ә ө"), 0.18)
    assert [w.word for w in words] == ["а", "ә", "ө"]
    assert words[0].start == 0
    assert words[-1].end == pytest.approx(.18)
    assert all(0 <= w.start < w.end <= .18 for w in words)
    assert all(left.end <= right.start for left, right in zip(words, words[1:]))


@pytest.mark.parametrize("kind", ["silence", "impulse", "tone"])
def test_log_mel_features_are_finite_float32(kind):
    audio = np.zeros(giga.RATE, dtype=np.float32)
    if kind == "impulse":
        audio[giga.RATE // 2] = 1
    if kind == "tone":
        audio[:] = np.sin(2 * np.pi * 440 * np.arange(giga.RATE) / giga.RATE)
    x = giga.features(audio)
    assert x.shape == (1, 64, 99)
    assert x.dtype == np.float32
    assert np.isfinite(x).all()
    if kind == "silence":
        np.testing.assert_allclose(x, np.log(1e-9), rtol=1e-6)
    else:
        assert np.ptp(x) > 1


def test_infer_obeys_encoded_length_and_discards_padding():
    def run(names, inputs):
        assert names == ["log_probs", "encoded_lengths"]
        assert inputs["features"].shape == (1, 64, 99)
        assert inputs["feature_lengths"].dtype == np.int64
        np.testing.assert_array_equal(inputs["feature_lengths"], [99])
        return peaks("қала    жоқ")[None], np.array([4], dtype=np.int64)

    engine = giga.GigaAM.__new__(giga.GigaAM)
    engine.net = SimpleNamespace(run=run)
    out = engine.infer(np.zeros(giga.RATE, dtype=np.float32))
    assert [w.word for w in giga.words_from_logits(out, 1)] == ["қала"]


@pytest.mark.parametrize("length", [28 * 16000, 28 * 16000 + 1, 44 * 16000, 60 * 16000])
def test_stitch_uses_each_frame_once_and_limits_window(length):
    engine = giga.GigaAM.__new__(giga.GigaAM)
    windows = []

    def infer(audio):
        # The signal is a ramp so any missing or duplicated frame is visible.
        windows.append((int(audio[0]), len(audio)))
        return audio[::giga.STRIDE, None]

    engine.infer = infer
    audio = np.arange(length, dtype=np.float32)
    out = engine.logits(audio)
    np.testing.assert_array_equal(out[:, 0], audio[::640])
    assert all(size <= 28 * 16000 for _, size in windows)
    if length == 60 * 16000:
        assert windows == [(0, 24 * 16000), (20 * 16000, 26 * 16000),
                           (42 * 16000, 18 * 16000)]


def fake_vad(monkeypatch, present):
    module = ModuleType("faster_whisper.vad")
    module.get_speech_timestamps = lambda x, **kwargs: [{"start": 0, "end": len(x)}] if present else []
    monkeypatch.setitem(sys.modules, "faster_whisper.vad", module)


@pytest.mark.parametrize("word_times", ["0", "1"])
def test_word_straddling_22_second_seam_is_decoded_once(monkeypatch, word_times):
    fake_vad(monkeypatch, True)
    monkeypatch.setenv("ASR_WORDS", word_times)
    engine = giga.GigaAM.__new__(giga.GigaAM)
    audio = np.arange(30 * 16000, dtype=np.float32)
    seam = 22 * 16000 // 640
    # Repeat "з" across the seam. Collapsing separately would give "қаззақ".
    timeline = peaks("_" * (seam - 3) + "қаззақ" + "_" * (len(audio) // 640 - seam - 3))

    def infer(chunk):
        first = int(chunk[0]) // 640
        return timeline[first:first + len(chunk) // 640]

    engine.infer = infer
    segment, = engine.recognize(audio)
    assert segment.text == "қазақ"
    if word_times == "1":
        word, = segment.words
        assert word.start < 22 < word.end
        assert word.end - word.start < .4
    else:
        assert segment.words == []


def test_silence_skips_inference_entirely(monkeypatch):
    fake_vad(monkeypatch, False)
    engine = giga.GigaAM.__new__(giga.GigaAM)
    engine.infer = lambda audio: pytest.fail("No speech detected, should not run acoustic model")
    assert engine.recognize(np.zeros(giga.RATE, dtype=np.float32)) == []

def test_acoustic_tie_for_kazakh_consonants_preserves_original_confidence():
    for pair in ("гғ", "кқ", "нң"):
        values = peaks(pair[0])
        values[0, giga.VOCAB.index(pair[0])] = np.log(.57)
        values[0, giga.VOCAB.index(pair[1])] = np.log(.43)
        word, = giga.words_from_logits(values, .1)
        assert word.word == pair[1]
        assert word.probability == pytest.approx(.43)
        assert giga.words_from_logits(peaks(pair[0]), .1)[0].word == pair[0]


def test_inference_recovers_from_gpu_exception_once():
    engine = giga.GigaAM.__new__(giga.GigaAM)
    engine.device, engine.preference = "cuda", "auto"
    def fail(*args):
        raise RuntimeError("out of memory")
    engine.net = SimpleNamespace(run=fail)
    def reload_cpu(device):
        assert device == "cpu"
        engine.device = device
        engine.net = SimpleNamespace(run=lambda *args: (peaks("иә")[None], [2]))
    engine.load = reload_cpu
    logits = engine.infer(np.zeros(16000, dtype=np.float32))
    assert engine.device == "cpu"
    assert giga.words_from_logits(logits, 1.)[0].word == "иә"

@pytest.mark.parametrize("present", [True, False])
def test_parallel_vad_gates_gpu_text(monkeypatch, present):
    import threading
    from concurrent.futures import ThreadPoolExecutor
    signals = [threading.Event(), threading.Event()]
    vad = ModuleType("faster_whisper.vad")
    def check(a, **opts):
        signals[0].set()
        assert signals[1].wait(2)
        return [1] if present else []
    vad.get_speech_timestamps = check
    monkeypatch.setitem(sys.modules, "faster_whisper.vad", vad)
    engine = giga.GigaAM.__new__(giga.GigaAM)
    engine.device = "cuda"
    def logits(a):
        signals[1].set()
        assert signals[0].wait(2)
        return peaks("сөз")
    engine.logits = logits
    with ThreadPoolExecutor(max_workers=1) as engine.vad_pool:
        result = engine.recognize(np.ones(16000, dtype=np.float32))
    assert [s.text for s in result] == (["сөз"] if present else [])


def test_missing_large_gpu_graph_is_explicit(monkeypatch, tmp_path):
    monkeypatch.setattr(giga, "ROOT", tmp_path)
    monkeypatch.setenv("ASR_DEVICE", "cuda")
    with pytest.raises(FileNotFoundError, match="half.onnx"):
        giga.GigaAM(large=True)
