"""Task semantics on the confirmed transcript, independent of microphone and server."""
import pytest

from journey import JOURNEYS
from rubric import TASKS, assess


@pytest.mark.parametrize("task,intro", [
    ("route", "Кітапханаға бару үшін"),
    ("route", "Мектептен кітапханаға қалай баруға болады?"),
    ("astana", "Бәйтерекке бару үшін"),
    ("almaty", "Көктөбеге көтерілу үшін"),
    ("day", "Сабақтан кейін"),
])
def test_unpunctuated_intro(task, intro):
    example = (TASKS | JOURNEYS)[task]["examples"][-1][1]
    raw = (intro + " " + example).lower().replace(".", "").replace("?", "")
    result = assess(task, raw)
    assert result["scores"] == [2, 2, 2]
    if task in JOURNEYS:
        assert [m["step"] for m in result["mentions"]] == [1, 2, 3]
        for m in result["mentions"]:
            assert raw[m["offset"]:].startswith(m["quote"])


def test_goal_clause_does_not_hide_real_inversion():
    text = "кітапханаға бару үшін алдымен мектептен шық содан кейін кітапханаға жетесің соңында саябаққа бар"
    result = assess("route", text)
    assert result["kind"] == "Порядок действий"
    assert result["quote"] == "кітапханаға жетесің соңында саябаққа"


def test_goal_need_not_be_repeated():
    text = "кітапханаға бару үшін алдымен мектептен шық сосын саябаққа дейін жүр де оңға бұрыл"
    assert assess("route", text)["scores"] == [2, 2, 2]


@pytest.mark.parametrize("denial", [
    "саябаққа барма",
    "саябаққа бармаймын",
    "саябаққа дейін бармадым",
    "саябаққа емес",
    "саябақ жоқ",
])
def test_denied_stop_is_not_an_instruction(denial):
    text = f"алдымен мектептен шық содан кейін {denial} соңында кітапханаға жетесің"
    result = assess("route", text)
    assert result["scores"][0] < 2
    assert result["quote"] == denial
    assert result["kind"] == "Нужна проверка"


@pytest.mark.parametrize("phrase", [
    "солға бұрыл",
    "сол жаққа бұрыл",
    "оңға бұрылма",
    "кітапханаға дейін жеткен жоқпын",
])
def test_contradiction_requires_an_actionable_quote(phrase):
    text = "Алдымен мектептен шық. Сосын саябаққа дейін түзу жүр. " + phrase
    if "кітапханаға" not in phrase:
        text += ". Соңында кітапханаға жетесің."
    result = assess("route", text)
    assert result["scores"][0] < 2
    assert result["quote"] == phrase


def test_denied_stop_is_not_shown_as_visited():
    text = "алдымен хан шатырдан шық содан кейін нұржолмен жүрме соңында бәйтерекке жетесің"
    result = assess("astana", text)
    assert [m["step"] for m in result["mentions"]] == [1, 3]
    assert result["quote"] == "нұржолмен жүрме"


@pytest.mark.parametrize("task,text", [
    ("route", "алдымен мектеп содан кейін саябақ соңында кітапхана"),
    ("astana", "Хан Шатыр, Нұржол, Бәйтерек"),
    ("almaty", "Республика сарайы, аспалы жол, Көктөбе"),
    ("atyrau", "Жайық, көпір, екінші жаға"),
])
def test_listing_does_not_explain_a_route(task, text):
    assert assess(task, text)["scores"] == [1, 0, 0]


@pytest.mark.parametrize("noun", ["паркингке", "паркетке", "парковкаға"])
def test_park_lookalikes(noun):
    text = f"Алдымен мектептен шық. Содан кейін {noun} бар. Соңында кітапханаға жетесің."
    assert assess("route", text)["kind"] == "Пропуск ориентира"


def test_librarian_is_not_the_destination():
    text = "Алдымен мектептен шық. Кейін саябаққа бар. Соңында кітапханашы келді."
    assert assess("route", text)["scores"][0] == 1


def test_neither_politeness_nor_a_negated_left_turn_denies_the_route():
    assert assess("tea", "Сіз алдымен суды қайнатасыз. Сосын шай саласыз. Соңында ыстық су құясыз.")["scores"] == [2, 2, 2]
    text = "Алдымен мектептен шық. Сосын саябаққа дейін жүр. Солға бұрылма, оңға бұрыл. Соңында кітапханаға жетесің."
    assert assess("route", text)["scores"] == [2, 2, 2]
