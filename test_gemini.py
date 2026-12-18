import base64
import json
import pytest
import httpx
import gemini
from rubric import TASKS, assess


@pytest.mark.parametrize("mode", ["audio", "text"])
def test_one_request(monkeypatch, mode):
    phrase = TASKS["route"]["examples"][1][1]
    result = dict(text=phrase, **assess("route", phrase))
    seen = []

    def mock(req):
        seen.append(req)
        assert "testkey" not in str(req.url) and req.headers["x-goog-api-key"] == "testkey"
        data = json.loads(req.content)
        assert data["generationConfig"]["responseJsonSchema"] == gemini.SCHEMA
        parts = data["contents"][0]["parts"]
        if mode == "audio":
            wav = base64.b64decode(parts[1]["inlineData"]["data"])
            assert wav[:4] == b"RIFF" and len(wav) == 32044
        else:
            assert json.loads(parts[0]["text"])["answer"] == phrase and len(parts) == 1
        return httpx.Response(200, json={"candidates":[{"finishReason":"STOP",
            "content":{"parts":[{"text":json.dumps(result)}]}}]})

    monkeypatch.setenv("GEMINI_API_KEY","testkey")
    with httpx.Client(transport=httpx.MockTransport(mock)) as client:
        monkeypatch.setattr(gemini, "CLIENT", client)
        req = {"task":"route"}
        req.update({"text":phrase} if mode == "text" else {"pcm":base64.b64encode(bytes(32000)).decode()})
        out = gemini.evaluate(req)
        assert len(seen) == 1 and out["result"] == result
        assert out["rules"]["kind"] == "Порядок действий"


@pytest.mark.parametrize("bad", [{"quote":"invented"}, {"text":"changed"}, {"scores":[1,3,0]},
                                  {"scores":[True,1,1]}, {"kind":"undefined"}, {"tip":""}])
def test_invalid(bad):
    phrase = TASKS["route"]["examples"][0][1]
    result = dict(text=phrase, **assess("route",phrase))
    with pytest.raises(ValueError):
        gemini.validate(result | bad, phrase)
