from types import SimpleNamespace

import numpy as np
import pytest

import speech
from journey import JOURNEYS, trace, suggestions
from rubric import assess
from test_app import server


@pytest.mark.parametrize("city", list(JOURNEYS))
def test_mission(city):
    good = JOURNEYS[city]["examples"][1][1]
    out = assess(city, good)
    assert out["scores"] == [2, 2, 2]
    assert [m["step"] for m in out["mentions"]] == [1, 2, 3]
    assert all(good[m["offset"]:].startswith(m["quote"]) for m in out["mentions"])


def test_city_variants_and_gap():
    assert [m["step"] for m in trace("astana", "Ханшатырдан Нұр жолмен Байтерекке")] == [1, 2, 3]
    assert [m["step"] for m in trace("almaty", "Көк-Төбеге")] == [3]
    assert trace("atyrau", "Жайықтың арғы бетіне")[1]["step"] == 3
    gap = assess("astana", "Алдымен Хан Шатырдан шық. Сосын Бәйтерекке жетесің.")
    assert [m["step"] for m in gap["mentions"]] == [1, 3]
    assert gap["kind"] == "Пропуск ориентира" and "Нұржол" not in gap["quote"]


def test_rust_travel_course():
    with server("soyle", course="travel") as (c, auth):
        assert c.get("/api/tasks").json()["tasks"] == JOURNEYS
        assert c.post("/api/audio?task=route", content=b"").status_code == 422
        text = JOURNEYS["astana"]["examples"][0][1]
        row = c.post("/api/answers",json={"task":"astana","text":text}).json()
        assert row["kind"] == "Порядок действий"
        assert [m["step"] for m in row["mentions"]] == [1, 3, 2]
        result = c.patch("/api/class/"+row["id"], headers=auth,
                         json={"text":JOURNEYS["astana"]["examples"][1][1]}).json()
        assert [m["step"] for m in result["mentions"]] == [1, 2, 3]
        assert c.get("/api/class",headers=auth).json()["weak"] == [0,0,0]


@pytest.mark.parametrize("city,heard,option", [
    ("almaty","көп төбеге","Көктөбеге"),
    ("astana","мыржол","Нұржол"),
    ("atyrau","көкірден","көпірден"),
])
def test_suggestion_does_not_count_as_visit(city, heard, option):
    assert suggestions(city,heard)[0]["candidate"] == option
    assert assess(city,heard)["mentions"] == []
    assert suggestions(city,"Алдымен шық. Сосын жүр.") == []
    for _,example in JOURNEYS[city]["examples"]:
        assert suggestions(city,example) == []


def test_silent_audio_never_loads_model(monkeypatch):
    monkeypatch.setattr(speech, "model", lambda: pytest.fail("model should stay unloaded"))
    assert speech.recognize(bytes(32000))["text"] == ""
    for n in (2,16001,speech.MAX_BYTES+2):
        with pytest.raises(ValueError):
            speech.recognize(bytes(n))


def test_metadata_and_gain(monkeypatch):
    sample = SimpleNamespace(word=" Атырау", start=0.2, end=0.8, probability=.35)

    def decode(audio):
        assert .01 < np.max(audio) < .1
        return [SimpleNamespace(text=" Атырау", words=[sample])]

    fake = SimpleNamespace(name="mock",device="cpu",fallback=False,recognize=decode)
    monkeypatch.setattr(speech,"model",lambda:fake)
    result = speech.recognize(np.full(16000,100,dtype="<i2").tobytes())
    assert result["text"] == "Атырау" and result["note"]
    assert result["words"][0] == {"word":"Атырау","start":.2,"end":.8,"probability":.35}


def test_auto_device_retry():
    engine = speech.Recognizer.__new__(speech.Recognizer)
    engine.device, engine.preference, engine.net = "cuda", "auto", None
    engine.load = lambda device: setattr(engine, "device", device)

    def fake(audio):
        if engine.device == "cuda":
            raise RuntimeError("out of memory")
        return ["ok"]

    engine.decode = fake
    assert engine.recognize(None) == ["ok"]
    assert engine.device == "cpu"

def test_library_spelling_is_a_suggestion_only():
    import worker
    raw = "мектептен шық китапханага бар"
    data = {"text":raw, "suggestions":suggestions("route",raw),
            "words":[dict(word=w,start=i*.5,end=(i+1)*.5) for i,w in enumerate(raw.split())]}
    worker.locate_suggestions(data)
    assert data["suggestions"] == [{"step":3, "candidate":"кітапханаға", "quote":"китапханага",
                                     "offset":raw.index("китапханага"), "start":1., "end":1.5}]
    assert data["text"] == raw
    assert suggestions("route","Саябаққа барма. Кітапханашы үйге кетті.") == []


def test_split_name_is_located_without_searching_old_occurrences():
    import worker
    data = {"text":"кел кө бірден өттім", "suggestions":suggestions("atyrau","кел кө бірден өттім"),
            "words":[dict(word=w,start=i*.5,end=(i+1)*.5) for i,w in enumerate("кел кө бірден өттім".split())]}
    worker.locate_suggestions(data)
    assert (data["suggestions"][0]["start"],data["suggestions"][0]["end"]) == (.5, 1.5)
    data["words"][0]["word"]="басқа"
    data["suggestions"]=suggestions("atyrau",data["text"])
    worker.locate_suggestions(data)
    assert "start" not in data["suggestions"][0]
