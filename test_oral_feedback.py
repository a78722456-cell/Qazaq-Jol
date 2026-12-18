"""Offline tests. These do not start the HTTP server or load a speech model."""
import pytest

from oral_feedback import evaluate
from rubric import TASKS, assess
from short_answers import PROMPTS


SOURCE = ("Әлия атасымен бірге Жайық өзенінің жағасына барды. "
          "Олар суда жүзіп жүрген аққуларды көрді. Әлия құстардың суретін салды. "
          "Кешке ол суретін анасына көрсетті.")


def check(task, text, **kwargs):
    result = evaluate(task, text, **kwargs)
    assert set(result) == {"scores", "kind", "tip", "quote", "grade"}
    assert len(result["scores"]) == 3
    assert all(type(n) is int and 0 <= n <= 2 for n in result["scores"])
    assert result["grade"] == max(1, round(sum(result["scores"]) * 10 / 6))
    assert result["kind"] and result["tip"]
    assert len(result["quote"]) <= 120 and result["quote"] in text
    if text.strip():
        assert result["quote"]
    return result


@pytest.mark.parametrize("task", ["route", "opinion", "greeting"])
def test_existing_rubrics(task):
    for _, text in (TASKS | PROMPTS)[task]["examples"]:
        old = assess(task, text)
        result = check(task, text)
        assert all(result[k] == value for k, value in old.items())


@pytest.mark.parametrize("task", ["speech", "map", "retell", "route", "opinion", "greeting"])
@pytest.mark.parametrize("text", ["", "    ", "123...?!", "[шу] м-м-м", "аааа ээээ ммм",
                                  "тест микрофона", "қққ ббб", "иә иә иә иә иә иә",
                                  "сәлем досым сәлем досым сәлем досым"])
def test_no_evidence(task, text):
    result = check(task, text, source=SOURCE)
    assert result["scores"] == [0, 0, 0] and result["grade"] == 1


def test_direct_overlap_is_not_proof_of_reading():
    copied = SOURCE.lower().replace(".", " ")
    result = check("retell", copied, source=SOURCE)
    assert result["kind"] == "Своими словами"
    assert result["grade"] < 10 and "совпадает" in result["tip"]
    assert result["quote"].startswith("әлия")


@pytest.mark.parametrize("source,text", [
    (SOURCE, "Қыз атасымен өзенге барды да құстарды бейнеледі"),
    ("Мұғалім балаларға әсем саябақты көрсетті. Олар бірге серуендеді.",
     "Ұстаз оқушылармен паркті аралады. Оларға әдемі жер ұнады."),
    ("Достарым шаһарға барды. Олар бірге саяхаттады.",
     "Жолдастарым қалаға бірге барып сапарға шықты"),
])
def test_paraphrases(source, text):
    result = check("retell", text, source=source)
    assert result["grade"] == 10


def test_retelling_is_not_just_a_name_or_random_topic():
    short = check("retell", "Әлия барды.", source=SOURCE)
    assert short["kind"] == "Неполный ответ"
    unrelated = check("retell", "Сабағымды оқимын. Одан кейін доп ойнаймын.", source=SOURCE)
    assert unrelated["kind"] == "Нужна проверка"
    assert unrelated["grade"] < 10
    assert check("retell", "Әлия атасымен өзенде құстарды көрді", source=SOURCE)["scores"][1] < 2


@pytest.mark.parametrize("example,text", [
    ("Бүгін күн жылы.", "Бүгін күн суық."),
    ("Маған сорпа беріңізші. Рақмет!", "Маған шай беріңізші, рахмет!"),
    ("Сәлем! Менің атым Айдана.", "Сәлем менің атым Аслан"),
])
def test_short_speech_accepts_alternatives(example, text):
    assert check("speech", text, example=example)["grade"] == 10


def test_shared_time_adverb_or_list_cannot_earn_full_credit():
    off_topic = check("speech", "Бүгін мен кітапханаға бардым.", example="Бүгін күн жылы.")
    assert off_topic["grade"] < 10
    listed = check("retell", "Әлия Жайық және аққулар мен атасы кешке ана", source=SOURCE)
    assert listed["grade"] < 10
    lunch = check("speech", "Маған сорпа беріңізші.", example="Маған сорпа беріңізші. Рақмет!")
    assert lunch["grade"] < 10 and "Рақмет" in lunch["tip"]


def test_prompt_only_and_missing_evidence():
    question = "Сен бүгін қайда барасың?"
    assert check("speech", question.lower(), prompt=question)["grade"] == 1
    assert check("speech", "Менің атым Алия.")["kind"] == "Нужна проверка"
    assert check("retell", SOURCE)["grade"] < 10


def test_map_landmarks_and_order():
    example = "Алдымен алаң көрінеді. Сосын орындықтар көрінеді."
    assert check("map", example, example=example)["grade"] == 10
    rev = check("map", "Алдымен орындықтар көрінеді сосын алаң көрінеді", example=example)
    assert rev["kind"] == "Порядок действий"
    assert check("map", "Алдымен алаң көрінеді", example=example)["kind"] == "Проверь ориентир"
    end = "Мен Астана қаласына келдім. Маған Бәйтерек ұнады."
    assert check("map", end, example=end)["grade"] == 10


def test_short_map_directions():
    example = "Тіке жүр. Алда алаң бар."
    assert check("map", "Түзу жүр алда алаң бар", example=example)["grade"] == 10
    for text in ["Солға бұрыл. Алда алаң бар.", "Тіке жүрме. Алда алаң бар."]:
        assert check("map", text, example=example)["kind"] == "Направление"


def test_long_input_preserves_an_exact_excerpt():
    text = "  " + ("Әлия өзенге барды. " * 22) + SOURCE
    result = check("retell", text, source=SOURCE)
    assert "Жайық" in result["quote"]
