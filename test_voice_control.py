"""Voice controls and feedback share no stored game audio or external APIs."""
import json

import pytest

import kazrush
import language_help as hints
import race_commands
from oral_feedback import evaluate


@pytest.mark.parametrize("raw,canonical", [
    ("солға", "солға"), ("сулгаа", "солға"), ("ОҢҒА!", "оңға"),
    ("онга", "оңға"), ("ортага", "ортаға"), ("секір", "секір"),
    ("сикр", "секір"), ("алга", "алға"), ("токта", "тоқта"),
    ("прыгай", None), ("жолға", None), ("алма", None), ("", None),
    ("оңға бұрыл", None), ("солға немесе оңға", None),
])
def test_whole_command(raw, canonical):
    assert race_commands.match(raw) == canonical


def test_large_model_fallback(monkeypatch,tmp_path):
    monkeypatch.setattr(race_commands, "ROOT", tmp_path)
    calls = []
    def speech(pcm):
        calls.append(len(pcm))
        return {"text":"ортаға"}
    assert race_commands.recognize(b"", speech)["command"] is None
    assert race_commands.recognize(bytes(8000), speech)["command"] == "ортаға"
    assert calls == [16000]


@pytest.mark.parametrize("task", ["route", "map", "opinion", "greeting", "word", "retell", "speech"])
def test_same_russian_quote_and_help_across_activities(task):
    row = evaluate(task, "Мен бүгін мектепке бардым, потом поверни направо!", example="кітап")
    assert row["language"] == {"fragment": "потом поверни направо", "source": "phrase",
                                "kazakh": "Сосын оңға бұрыл."}


def test_local_translator_on_russian_part_only(monkeypatch):
    calls = []
    def translate(text):
        calls.append(text)
        return "Мен футбол ойнағанды ұнатамын."
    monkeypatch.setattr(kazrush, "translate", translate)
    row = evaluate("speech", "Менің атым Әли. Я люблю играть в футбол!")
    assert calls == ["Я люблю играть в футбол"]
    assert row["language"]["source"] == "model"
    assert row["language"]["fragment"] == "Я люблю играть в футбол"


def test_offline_fallback_labels_example(monkeypatch):
    monkeypatch.setattr(kazrush, "ROOT", hints.ATLAS)
    row = evaluate("route","Я хочу")
    assert row["language"]["source"] == "example"
    assert row["language"]["kazakh"].startswith("Мектептен")


def test_city_and_kazakh_material():
    examples = ["Алматы, Астана, Атырау", "Мен он үш жастамын.", "Мен футбол ойнаймын.",
                "Сәлем! Менің атым Арман.", "Мен не істеймін?", "Бұл әдемі қала."]
    examples.extend(r[2] for r in json.loads((hints.ATLAS/"race.json").read_text(encoding="utf8")))
    data = json.loads((hints.ATLAS/"routes.json").read_text(encoding="utf8"))
    for city in ["astana", "almata", "atyrau"]:
        for row in data[city]:
            for scope in [row, row.get("route_to_next") or {}]:
                examples.extend(v for k,v in scope.items() if k.endswith("_kz") and isinstance(v,str))
    for text in examples:
        assert not hints.russian_span(text), text


def test_corrected_response_clears_hint():
    assert evaluate("speech","Мне нравится Атырау.")["language"]["kazakh"]=="Маған Атырау ұнайды."
    assert "language" not in evaluate("speech","Маған Атырау ұнайды.")


def test_screenshot_keeps_original_and_credits_order():
    text = "мен бірінші школға барам содан кейін паркқа барам содан кейін библиотекаға барамын"
    row = evaluate("route", text)
    assert row["scores"] == [1,2,1] and row["grade"] == 7
    assert row["quote"] == text and "мектептен" in row["tip"]
    assert dict(row["language"]["changes"]) == {
        "школға": "мектепке", "паркқа": "саябаққа", "библиотекаға": "кітапханаға"}
    assert "мектептен" in row["language"]["example"]


def test_case_and_denial_are_preserved():
    text = "Алдымен школдан шық. Сосын паркқа барма. Соңында библиотекаға жетесің."
    row = evaluate("route", text)
    assert row["quote"] == "паркқа барма" and row["scores"][0] < 2
    assert dict(row["language"]["changes"])["школдан"] == "мектептен"
    assert "language" not in evaluate("route", "Мен мектептен шығып, саябаққа бардым. Кітапханаға жеттім.")


@pytest.mark.parametrize("word,expected", [
    ("школаға", "мектепке"), ("библиотекада", "кітапханада"),
    ("школга", "мектепке"), ("магазиннен", "дүкеннен"), ("парк-қа", "саябаққа"),
    ("кітапханаға", None), ("парковкаға", None), ("паркетке", None), ("друга", None)])
def test_mixed_forms(word,expected):
    from mixed_words import replace_mixed
    normalized,changes = replace_mixed(word)
    assert normalized == (expected or word)
    assert bool(changes) == bool(expected)


@pytest.mark.parametrize("raw,commands", [
    ("солға секір", ["солға","секір"]), ("оңға сийкыр", ["оңға","секір"]),
    ("орт ага", ["ортаға"]), ("сол жаққа", ["солға"]), ("оң", ["оңға"]),
    ("секір секір", ["секір"]), ("солға оңға", []), ("қалаға бар", []),
    ("тоқташы", ["тоқта"]), ("тоқтай тұр", ["тоқта"]), ("жалғастыр", ["алға"]),
    ("алға қарай", ["алға"]), ("сыл", []), ("алда", []), ("жолда", []),
    ("оңға алға", []), ("мен тоқта", []), ("секір тоқта", [])])
def test_command_bursts(raw,commands):
    assert race_commands.parse_commands(raw) == commands


@pytest.mark.parametrize("heard", ["еңкей","еңкей еңкей","төмен","төменге","отыр"])
def test_runner_down(heard):
    assert race_commands.parse_commands(heard)==["еңкей"]


def test_runner_label_cannot_confirm_a_lane(monkeypatch):
    import runner_voice
    monkeypatch.setattr(runner_voice, "recognize", lambda *_: dict(
        command="алға", commands=["алға"], inferred=False, heard="алга", shape=[1]))
    monkeypatch.setattr(runner_voice, "word_from_audio", lambda _: ("алма", .97))
    result = runner_voice.runner_request(b"sample", None, gate=True)
    assert not result["commands"] and result["gateWord"]=="алма"
    assert result["shape"] is None
    assert "gateWord" not in runner_voice.runner_request(b"sample",None)


def test_uncertain_runner_word_is_only_a_suggestion(monkeypatch):
    import runner_voice
    monkeypatch.setattr(runner_voice,"recognize",lambda *_:dict(
        command=None,commands=[],inferred=False,heard=""))
    monkeypatch.setattr(runner_voice,"word_from_audio",lambda _:("көл",.68))
    row=runner_voice.runner_request(b"sample",None,gate=True)
    assert row["suggestion"]=="көл" and "gateWord" not in row and not row["commands"]
    assert "suggestion" not in runner_voice.runner_request(b"sample",None)


@pytest.mark.parametrize("word,score,expected", [
    ("солға",.98,True), ("солға",.78,False), ("оңға",.99,False),
    ("отыр",.98,False), ("алға",.99,False)
])
def test_preview_needs_agreement_with_the_recognized_command(monkeypatch, word, score, expected):
    import runner_voice as rv
    monkeypatch.setattr(rv, "recognize", lambda *args,**kwargs: dict(
        command="солға", commands=["солға"], inferred=False, heard="солға"))
    monkeypatch.setattr(rv, "word_from_audio", lambda _: (word,score))
    row=rv.runner_request(b"voice", None, preview=True)
    assert row.get("verifiedCommand",False)==expected
    assert row["commands"]==["солға"]


def test_confident_down_skips_only_redundant_movement_retry(monkeypatch):
    import runner_voice as rv
    def decode(pcm, fallback, *, skip_retry):
        assert skip_retry("иңкий")
        assert not skip_retry("солға")
        return dict(command=None,commands=[],inferred=False,heard="иңкий")
    monkeypatch.setattr(rv,"recognize",decode)
    monkeypatch.setattr(rv,"word_from_audio",lambda _:("еңкей",.99))
    row=rv.runner_request(b"voice", None, preview=True)
    assert row["verifiedCommand"] and row["commands"]==["еңкей"]


def test_gate_label_needs_no_second_decode(monkeypatch):
    import runner_voice as rv
    monkeypatch.setattr(rv,"recognize",lambda *_:pytest.fail("redundant inference"))
    monkeypatch.setattr(rv,"word_from_audio",lambda _:("мектеп",.99))
    row=rv.runner_request(b"voice",None,gate=True)
    assert row["gateWord"]=="мектеп" and not row["commands"]


@pytest.mark.parametrize("heard", ["қолға", "колга", "ортада", "ортода"])
def test_nearby_words_never_trigger_profile_or_denoised_retry(monkeypatch, tmp_path, heard):
    import numpy as np
    from types import SimpleNamespace
    model = SimpleNamespace(infer=lambda _: None)
    monkeypatch.setattr(race_commands, "_model", model)
    (tmp_path / "model.int8.onnx").touch()
    monkeypatch.setattr(race_commands, "ROOT", tmp_path)
    monkeypatch.setattr(race_commands, "words_from_logits", lambda *_: [SimpleNamespace(word=heard, probability=.9)])
    monkeypatch.setattr(race_commands, "acoustic_match", lambda _: "солға")
    monkeypatch.setattr(race_commands, "denoise", lambda _: pytest.fail("unexpected retry"))
    audio = np.array([1200, -1200]*4000, dtype="<i2")
    result = race_commands.recognize(audio.tobytes(), None)
    assert not result["commands"] and result["shape"] is None
