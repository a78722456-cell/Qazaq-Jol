"""The demo must recognize the selected sound and keep the reference separate."""
import wave
import pytest

import local_atlas as atlas


@pytest.mark.parametrize("statuses,success", [
    ([429, 429, 200], True), ([429]*6, False), ([503], False)
])
def test_shared_worker_retries_only_busy_responses(monkeypatch, statuses, success):
    replies = iter(statuses)
    requests = []

    class Connection:
        def __init__(self, *args, **kwargs):
            self.status = next(replies)

        def request(self, method, path, body, headers):
            requests.append(body)

        def getresponse(self):
            return self

        def read(self):
            return b'{"text":"ok"}'

        def close(self):
            pass

    monkeypatch.setattr(atlas.http.client, "HTTPConnection", Connection)
    monkeypatch.setattr(atlas.time, "sleep", lambda _: None)
    if success:
        assert atlas.worker_transcribe(b"audio") == {"text":"ok"}
    else:
        with pytest.raises(OSError):
            atlas.worker_transcribe(b"audio")
    assert requests == [b"audio"] * len(statuses)


def test_selected_voice(monkeypatch, tmp_path):
    monkeypatch.setattr(atlas, "PRIVATE", tmp_path)
    clip = "route-09"
    with wave.open(str(tmp_path / (clip + ".wav")), "wb") as wav:
        wav.setparams((1, 2, 16000, 0, "NONE", "NONE"))
        wav.writeframes(bytes(32000))
    (tmp_path / (clip + ".txt")).write_text("Проверенный вариант", encoding="utf8")
    heard = "Мектептен шық. Содан кейін оңға бұрыл."
    def recognize(pcm):
        assert pcm == bytes(32000)
        return {"text": heard}
    monkeypatch.setattr(atlas, "speech_request", recognize)
    result = atlas.transcribe_demo(clip)
    assert result["text"] == heard
    assert result["reference"] == "Проверенный вариант"
    assert result["feedback"] == atlas.evaluate("route", heard)
    monkeypatch.setattr(atlas, "speech_request", lambda pcm: {"text": ""})
    with pytest.raises(OSError):
        atlas.transcribe_demo(clip)


@pytest.mark.parametrize("clip", [None, "unknown", "route-09.wav", "../route-09", []])
def test_unlisted_recording_rejected(clip):
    with pytest.raises(ValueError):
        atlas.transcribe_demo(clip)
