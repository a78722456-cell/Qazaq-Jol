import pytest

from rubric import assess, TASKS
from short_answers import PROMPTS
from test_app import server
from worker import dispatch


@pytest.mark.parametrize("task,phrase,scores,kind", [
    ("opinion", "Маған Атырау ұнамайды.", [1, 1, 2], "Нет причины"),
    ("opinion", "Атырау өте әдемі, өйткені", [1, 1, 2], "Нет причины"),
    ("opinion", "Атырау байлы қала", [1, 1, 1], "Словарь"),
    ("opinion", "Маған Алматы ұнайды, өйткені таулар бар.", [0, 0, 0], "Нужна проверка"),
    ("opinion", "Атырауда саябақ бар.", [1, 0, 1], "Нужна проверка"),
    ("greeting", "Тәуелсіздік күні құтты болсын!", [1, 1, 2], "Нет пожелания"),
    ("greeting", "Тәуелсіздік күні", [1, 0, 1], "Пропуск шага"),
    ("greeting", "Туған күніңмен! Аман бол!", [0, 0, 0], "Нужна проверка"),
    ("greeting", "Тәуелсіздік күніңізбен! Сізге бақыт тілеймін.", [2, 2, 2], "Цель достигнута"),
])
def test_short_answers(task, phrase, scores, kind):
    row = assess(task, phrase)
    assert row["kind"] == kind and row["scores"] == scores
    assert row["tip"] and row["quote"] and row["quote"] in phrase


def test_demo_class(monkeypatch):
    monkeypatch.setenv("SOYLE_COURSE", "demo")
    assert dispatch({"op": "tasks"}, True)["tasks"] == TASKS
    with server("soyle", course="demo") as (client, auth):
        tasks = client.get("/api/tasks").json()["tasks"]
        assert tasks == {"route": TASKS["route"], **PROMPTS}
        for name, task in tasks.items():
            for index, (_, phrase) in enumerate(task["examples"]):
                row = client.post("/api/answers", json={"task": name, "text": phrase}).json()
                assert row["quote"] in phrase
                assert (row["scores"] == [2, 2, 2]) == (index == len(task["examples"]) - 1)
        issues = client.get("/api/class", headers=auth).json()["issues"]
        assert issues == {"Пропуск ориентира": 1, "Порядок действий": 1, "Нет причины": 1, "Нет пожелания": 1}
