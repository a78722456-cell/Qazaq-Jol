"""Independent regression cases using free answers and isolated classroom sessions."""
import base64
import io
import wave

import pytest

import speech
import worker
from rubric import assess
from test_app import PCM, server


@pytest.mark.parametrize("task,text", [
    ("route", "Кітапханаға бару үшін алдымен мектептен шық. Содан кейін саябаққа дейін "
              "түзу жүр. Соңында оңға бұрылып, кітапханаға жетесің."),
    ("astana", "Бәйтерекке жету үшін алдымен Хан Шатырдан шық. Содан кейін "
               "Нұржолмен жүр. Соңында Бәйтерекке жетесің."),
    ("day", "Сабақтан кейін алдымен үйге келемін. Содан кейін тамақ ішемін. "
            "Соңында үй тапсырмасын орындаймын."),
])
def test_intro_is_not_a_visit(task, text):
    result = assess(task, text)
    assert result["scores"][1] == 2, result
    assert result["kind"] != "Порядок действий"


@pytest.mark.parametrize("task,text", [
    ("route", "Алдымен мектептен шық. Содан кейін саябаққа барма. Соңында кітапханаға жетесің."),
    ("route", "Алдымен мектептен шық. Содан кейін паркетке қара. Соңында кітапханаға жетесің."),
    ("tea", "Алдымен суды қайнатамын. Содан кейін салат жеймін. Соңында ыстық су құямын."),
])
def test_missing_or_contradicted_step_cannot_earn_full_credit(task, text):
    result = assess(task, text)
    assert result["kind"] != "Цель достигнута", result
    assert result["scores"][0] < 2, result
    assert result["tip"].strip() and result["quote"].strip() in text


def test_unpunctuated_speech_still_identifies_actual_inversion():
    text = "алдымен мектептен шық содан кейін кітапханаға жетесің соңында саябаққа бар"
    result = assess("route", text)
    assert result["kind"] == "Порядок действий"
    quote = result["quote"]
    assert quote in text and quote.index("кітапханаға") < quote.index("саябаққа")


def test_polite_second_person_verbs_are_not_negations():
    text = "Сіз алдымен суды қайнатасыз. Сосын шай саласыз. Соңында ыстық су құясыз."
    result = assess("tea", text)
    assert result["scores"] == [2, 2, 2], result
    assert result["kind"] == "Цель достигнута"


def test_explicit_correction_must_precede_landmark_credit(monkeypatch):
    text = "🎙 хан шатырдан шық содан кейін мыржол бульварымен жүр соңында бәйтерекке жетесің"
    pcm = bytes(16_000)

    def transcript(raw):
        assert raw == pcm
        return {"text": text, "words": [], "note": ""}

    monkeypatch.setattr(speech, "recognize", transcript)
    draft = worker.dispatch({"op": "speech", "task": "astana",
                             "pcm": base64.b64encode(pcm).decode()}, False)
    assert draft["text"] == text
    candidate = next(s for s in draft["suggestions"] if s["step"] == 2)
    assert text.startswith(candidate["quote"], candidate["offset"])
    original = assess("astana", draft["text"])
    assert [m["step"] for m in original["mentions"]] == [1, 3]
    corrected = text.replace(candidate["quote"], candidate["candidate"], 1)
    assert [m["step"] for m in assess("astana", corrected)["mentions"]] == [1, 2, 3]


def test_unavailable_asr_preserves_the_draft_schema(monkeypatch):
    def fail(_):
        raise RuntimeError("private backend details")

    monkeypatch.setattr(speech, "recognize", fail)
    result = worker.dispatch({"op": "speech", "task": "astana",
                              "pcm": base64.b64encode(bytes(16_000)).decode()}, False)
    assert result["text"] == ""
    assert result["words"] == [] and result["suggestions"] == []
    assert result["note"] and "private backend details" not in result["note"]


def upload(c, task, pcm=bytes(16_000)):
    response = c.post("/api/audio", params={"task": task}, content=pcm, headers=PCM)
    response.raise_for_status()
    return response.json()["draft"]


def test_api_draft_belongs_to_selected_mission_until_success():
    with server("soyle", course="travel") as (c, auth):
        draft = upload(c, "almaty")
        payload = {"task": "astana", "draft": draft, "text": "Хан Шатырдан шық."}
        wrong = c.post("/api/answers", json=payload)
        assert wrong.status_code == 422
        assert c.get("/api/class", headers=auth).json()["count"] == 0
        payload.update(task="almaty", text="Республика сарайына бар.")
        saved = c.post("/api/answers", json=payload)
        assert saved.is_success and saved.json()["audio"]
        assert c.post("/api/answers", json=payload).status_code == 410
        assert c.get("/api/class", headers=auth).json()["count"] == 1


def test_api_teacher_recheck_keeps_original_audio_and_refreshes_evidence():
    # A nonzero PCM pattern below the silence threshold makes byte identity testable.
    pcm = b"\x02\x00\xfe\xff" * 4_000
    with server("soyle") as (c, auth):
        draft = upload(c, "route", pcm)
        text = "Алдымен мектептен шық. Содан кейін оңға бұрыл. Соңында кітапханаға жетесің."
        first = c.post("/api/answers", json={"task": "route", "text": text, "draft": draft}).json()
        assert first["kind"] == "Пропуск ориентира"
        route = "/api/class/" + first["id"]
        new_text = text.replace("оңға бұрыл", "саябаққа дейін жүр де, оңға бұрыл")
        final = c.patch(route, json={"text": new_text}, headers=auth).json()
        assert final["reviewed"] and final["audio"] and final["id"] == first["id"]
        assert final["scores"] == [2, 2, 2] and final["quote"] in new_text
        summary = c.get("/api/class", headers=auth).json()
        assert summary["count"] == 1 and summary["weak"] == [0, 0, 0]
        assert "Пропуск ориентира" not in summary["issues"]
        audio = c.get(route + "/wav", headers=auth)
        with wave.open(io.BytesIO(audio.content)) as wav:
            assert wav.getparams()[:3] == (1, 2, 16_000)
            assert wav.readframes(wav.getnframes()) == pcm


def test_api_expired_and_cleared_drafts_are_rejected():
    with server("soyle") as (c, auth):
        drafts = [upload(c, "route") for _ in range(6)]
        payload = {"task": "route", "text": "Мектептен шық.", "draft": drafts[0]}
        assert c.post("/api/answers", json=payload).status_code == 410
        payload["draft"] = drafts[1]
        assert c.post("/api/answers", json=payload).is_success
        assert c.delete("/api/class", headers=auth).is_success
        payload["draft"] = drafts[-1]
        assert c.post("/api/answers", json=payload).status_code == 410
        assert c.get("/api/class", headers=auth).json()["count"] == 0
