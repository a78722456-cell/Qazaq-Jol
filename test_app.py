import io
import wave
import pytest
import os
import subprocess
from contextlib import contextmanager
import httpx
import worker
import speech
from rubric import assess, TASKS


@contextmanager
def server(name, course="standard"):
    env = dict(os.environ, TEACHER_KEY="test-only", SOYLE_COURSE=course, SOYLE_PORT="0",
               ASR_PRELOAD="0")
    env.pop("GEMINI_API_KEY", None)
    binary = os.path.join(os.getenv("CARGO_TARGET_DIR","target"), "release", name + (".exe" if os.name == "nt" else ""))
    proc = subprocess.Popen([binary], env=env, stdout=subprocess.PIPE, text=True)
    try:
        url = proc.stdout.readline().strip()
        key = proc.stdout.readline().strip().split(": ")[-1]
        assert url.startswith("http://127.0.0.1:") and key
        with httpx.Client(base_url=url, headers={"X-Soyle": "1"}, timeout=40, trust_env=False) as c:
            yield c, {"Authorization": "Bearer " + key}
    finally:
        proc.terminate()
        proc.wait(timeout=5)


@pytest.fixture
def client():
    with server("soyle") as (c, _):
        yield c


AUTH = {"Authorization": "Bearer test-only"}
PCM = {"Content-Type": "application/octet-stream"}


@pytest.mark.parametrize("task,index,scores,kind", [
    ("route", 0, [1, 2, 2], "Пропуск ориентира"),
    ("route", 1, [2, 0, 2], "Порядок действий"),
    ("route", 2, [2, 2, 2], "Цель достигнута"),
    ("tea", 0, [1, 2, 2], "Пропуск шага"),
    ("tea", 1, [2, 2, 2], "Цель достигнута"),
    ("day", 0, [2, 1, 2], "Слова-связки"),
    ("day", 1, [2, 2, 2], "Цель достигнута"),
])
def test_cases(task, index, scores, kind):
    text = TASKS[task]["examples"][index][1]
    result = assess(task, text)
    assert result["scores"] == scores and result["kind"] == kind
    assert result["tip"] and result["quote"] and result["quote"] in text
    if task == "route" and index == 1:
        assert result["quote"] == "кітапханаға жетесің. Соңында саябаққа"


def test_review(client):
    uid = client.post("/api/answers", json={"task":"route", "text":"Мектептен шық."}).json()["id"]
    path = "/api/class/" + uid
    assert client.get("/api/class").status_code == 401
    assert client.patch(path, json={}).status_code == 401
    assert client.delete("/api/class").status_code == 401
    assert client.get(path + "/wav").status_code == 401
    text = TASKS["route"]["examples"][2][1]
    for invalid in ([3, 0, 0], [0, 0], [True, 2, 2]):
        assert client.patch(path, json=dict(text=text, scores=invalid), headers=AUTH).status_code == 422
    edited = client.patch(path, json=dict(text=text, scores=[1,2,1], tip="Ещё раз"), headers=AUTH)
    assert edited.json()["tip"] == "Ещё раз"
    assert client.get("/api/class", headers=AUTH).json()["weak"] == [1,0,1]
    recalc = client.patch(path, json=dict(text=text), headers=AUTH)
    assert recalc.json()["scores"] == [2,2,2]
    assert client.get("/api/class", headers=AUTH).json()["issues"] == {}


def test_audio(client):
    pcm = bytes(speech.MAX_BYTES)
    data = client.post("/api/audio", content=pcm, headers=PCM).json()
    assert not data["text"] and data["note"]
    submission = dict(task="route", draft=data["draft"], text="Мектептен шық.")
    uid = client.post("/api/answers", json=submission).json()["id"]
    assert client.post("/api/answers", json=submission).status_code == 410
    path = f"/api/class/{uid}/wav"
    result = client.get(path, headers=AUTH)
    assert result.headers["cache-control"] == "no-store"
    with wave.open(io.BytesIO(result.content)) as audio:
        assert audio.getnframes() == 60*16000 and audio.getframerate() == 16000
        assert audio.readframes(audio.getnframes()) == pcm
    assert client.delete("/api/class", headers=AUTH).is_success
    assert client.get(path, headers=AUTH).status_code == 404


def test_fallback(monkeypatch):
    def fail(_):
        raise RuntimeError("internal")
    monkeypatch.setattr(speech, "recognize", fail)
    result = worker.dispatch({"op":"speech", "pcm":"AAAA"}, False)
    assert result["note"] and not result["text"]


def test_validation(client):
    for size, code in [(2,422), (16001,422), (speech.MAX_BYTES+2,413)]:
        assert client.post("/api/audio", content=bytes(size), headers=PCM).status_code == code
    assert client.post("/api/audio", json={}).status_code == 415
    assert client.post("/api/answers", json={"task":"route","text":" "}).status_code == 422
    assert client.post("/api/answers", json={"task":"other","text":"test"}).status_code == 422
    assert client.post("/api/answers", headers={"Origin":"https://example.org"}).status_code == 403
    assert client.get("/", headers={"Host":"example.org"}).status_code == 400
    assert client.get("/app.py").status_code == 404
    assert client.get("/api/tasks").json()["tasks"] == TASKS
    assert client.post("/api/evaluate/route/text", json={"text":"test"}).status_code == 404
    assert client.get("/lab.js").status_code == 404


def test_lab_isolated():
    with server("lab") as (c, auth):
        assert c.get("/api/tasks").status_code == 401
        assert c.get("/api/tasks",headers=auth).json()["tasks"] == TASKS
        assert c.get("/api/class",headers=auth).status_code == 404
        assert c.get("/ui.js").status_code == 404
        result = c.post("/api/evaluate/route/text",headers=auth,json={"text":"test"})
        assert result.status_code == 502 and "GEMINI_API_KEY" in result.json()["detail"]
        assert c.post("/api/evaluate/route/audio",headers=auth,json={}).status_code == 415
