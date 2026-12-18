"""School workflow tests operate only on temporary databases, without HTTP or ASR."""
from concurrent.futures import ThreadPoolExecutor
import json
import sqlite3

import pytest

import school


@pytest.fixture(autouse=True)
def isolated_db(tmp_path, monkeypatch):
    monkeypatch.setattr(school, "DB", tmp_path / "private" / "school.db")


PASSWORD = "демо пароль 0123"
LESSON = dict(title="Открытка", kind="retell", prompt="Мәтінді айтып бер.", source="Қалада саябақ бар.",
              example="Саябақта гүлдер өседі.")
ANSWER = dict(place="Библиотека", transcript="Мектептен шық.", scenarioId="library",
              auto={"scores": [1, 0, 1], "tip": "Добавь ориентир."}, assignmentId=None, stop=None,
              prompt="Мектептен кітапханаға қалай баруға болатынын түсіндір.", example="Мектептен шық.",
              durationMs=1000, mimeType="audio/wav", audio=b"sample audio", trial=True)
REVIEW = dict(scores=[2, 1, 2], grade=8, tip="Свяжи предложения.", transcript="Мектептен шық!",
              issues=["Слова-связки"])


def account(login, role="student"):
    return school.call("register", dict(login=login, name=login, role=role, password=PASSWORD), None)


def run(user, op, **data):
    return school.call(op, data, user["token"])


def reject(user, op, **data):
    with pytest.raises(school.Error):
        run(user, op, **data)


def state(user):
    return run(user, "state")


def test_sessions_normalized_login_password_digest_and_expiry(monkeypatch):
    user = account("Әлия")
    assert user["user"]["login"] == "әлия"
    assert set(user["user"]) == {"login", "name", "id", "role", "trialDone"}
    with pytest.raises(school.Error):
        account("ӘЛИЯ")
    reject(user, "login", login="Әлия", password="incorrect!")
    other = run(user, "login", login=" әлия ", password=PASSWORD)
    assert other["user"] == user["user"] and other["token"] != user["token"]
    assert PASSWORD.encode() not in school.DB.read_bytes()
    assert user["token"].encode() not in school.DB.read_bytes()
    run(user, "logout")
    reject(user, "state")
    assert state(other)["user"] == user["user"]
    expiry = school.time.time() + school.SESSION_SECONDS + 2
    monkeypatch.setattr(school.time, "time", lambda: expiry)
    reject(other, "state")


def test_validation_and_trial_gate_are_atomic():
    user = account("student")
    reject(user, "createClass", name="Чужой класс")
    reject(user, "createLesson", **LESSON)
    for changes in ({"trial": False}, {"scenarioId": "atyrau"}, {"audio": b""}, {"audio": "data:"},
                    {"mimeType": "text/html"}, {"durationMs": 60001}, {"durationMs": True},
                    {"stop": 71}, {"transcript": " "}, {"assignmentId": "unavailable"},
                    {"trial": 1}, {"auto": {"score": float("nan")}}):
        reject(user, "submit", **(ANSWER | changes))
    assert not state(user)["user"]["trialDone"] and state(user)["attempts"] == []
    for mime in ("audio/webm;codecs=opus", "audio/mp4", "audio/mpeg", "audio/wav"):
        saved = run(user, "submit", **(ANSWER | {"mimeType": mime, "durationMs": 60000, "stop": 70}))
        assert run(user, "audio", id=saved["id"]) == {"audio": ANSWER["audio"], "mimeType": mime}
    assert state(user)["user"]["trialDone"] and len(state(user)["attempts"]) == 4
    run(user, "submit", **(ANSWER | {"trial": False, "scenarioId": None, "stop": 0}))


def test_invitation_does_not_grant_earlier_audio_or_review_rights():
    teacher, user = account("teacher", "teacher"), account("оқушы")
    cls = run(teacher, "createClass", name="7А")
    run(teacher, "addStudent", classId=cls["id"], login="ОҚУШЫ")
    assert state(teacher)["classes"][0]["pendingLogins"] == ["оқушы"]
    assert state(teacher)["students"] == []
    assert state(user)["classes"] == []
    invite, = state(user)["invitations"]
    assert invite == dict(classId=cls["id"], name="7А", code=cls["code"], teacherName="teacher")
    early = run(user, "submit", **ANSWER)["id"]
    reject(teacher, "audio", id=early)
    run(user, "joinClass", code=invite["code"].lower())
    assert state(user)["invitations"] == []
    assert state(teacher)["classes"][0]["pendingLogins"] == []
    assert state(teacher)["attempts"] == []
    reject(teacher, "audio", id=early)
    reject(teacher, "review", id=early, review=REVIEW)
    latest = run(user, "submit", **ANSWER)["id"]
    assert [a["id"] for a in state(teacher)["attempts"]] == [latest]
    assert run(teacher, "audio", id=latest)["audio"] == ANSWER["audio"]
    assert run(user, "audio", id=early)["audio"] == ANSWER["audio"]


def test_class_and_personal_assignments_and_separate_teacher_access():
    teacher, second = account("teacher", "teacher"), account("second", "teacher")
    user, peer = account("first"), account("other")
    cls = run(teacher, "createClass", name="7Б")
    other_cls = run(second, "createClass", name="7В")
    lid = run(teacher, "createLesson", **LESSON)["id"]
    target = dict(studentId=user["user"]["id"], classId=cls["id"], lessonId=lid, due="2028-02-29")
    reject(teacher, "assign", **target)
    reject(second, "addStudent", classId=cls["id"], login="first")
    for student in (user, peer):
        run(student, "joinClass", code=cls["code"])
    run(user, "joinClass", code=other_cls["code"])
    reject(teacher, "assign", **(target | {"due": "2027-02-29"}))
    reject(second, "assign", **target)
    reject(second, "assign", **(target | {"classId": other_cls["id"]}))
    reject(user, "assign", **target)
    reject(teacher, "joinClass", code=other_cls["code"])
    assert len(state(teacher)["students"]) == 2 and len(state(user)["students"]) == 0
    assert all(c["studentIds"] == [user["user"]["id"]] for c in state(user)["classes"])
    assignment = run(teacher, "assign", **target)["id"]
    assert state(peer)["assignments"] == [] and state(peer)["lessons"] == []
    assert state(second)["assignments"] == [] and state(second)["lessons"] == []
    assert state(user)["lessons"] == [LESSON | {"id": lid}]
    public = run(teacher, "assign", **(target | {"studentId": None, "due": ""}))["id"]
    assert [a["id"] for a in state(peer)["assignments"]] == [public]
    homework = ANSWER | dict(trial=False, assignmentId=assignment, scenarioId=None,
                             place="Изменено", prompt="Изменено", example="Изменено")
    reject(user, "submit", **homework)
    for student in (user, peer):
        run(student, "submit", **ANSWER)
    reject(peer, "submit", **homework)
    run(peer, "submit", **(homework | {"assignmentId": public}))
    attempt = run(user, "submit", **homework)["id"]
    for observer in (second, peer):
        assert attempt not in [r["id"] for r in state(observer)["attempts"]]
        reject(observer, "audio", id=attempt)
        reject(observer, "review", id=attempt, review=REVIEW)
    reject(user, "review", id=attempt, review=REVIEW)
    for bad in ({"scores": [2, True, 1]}, {"scores": [0, 2, 3]}, {"scores": [0]},
                {"grade": 0}, {"grade": 11}, {"tip": " "}, {"issues": "ошибка"}):
        reject(teacher, "review", id=attempt, review=REVIEW | bad)
    before = state(user)["attempts"][0]
    assert before["review"] is None
    assert before["place"] == LESSON["title"] and before["prompt"] == LESSON["prompt"]
    assert before["example"] == LESSON["example"] and before["studentId"] == user["user"]["id"]
    assert before["auto"] == ANSWER["auto"] and before["time"] > 1_000_000_000_000
    run(teacher, "review", id=attempt, review=REVIEW)
    assert state(user)["attempts"][0] == before | {"review": REVIEW | {"teacherId": teacher["user"]["id"]}}
    assert run(user, "audio", id=attempt)["audio"] == ANSWER["audio"]
    assert "sample audio" not in json.dumps(state(teacher))


def test_parallel_saves_keep_all_recordings():
    user = account("parallel")
    with ThreadPoolExecutor(max_workers=4) as pool:
        results = list(pool.map(lambda _: run(user, "submit", **ANSWER)["id"], range(8)))
    assert len(set(results)) == len(state(user)["attempts"]) == 8
    db = sqlite3.connect(school.DB)
    try:
        assert db.execute("SELECT count(*) FROM recordings").fetchone()[0] == 8
        assert not db.execute("PRAGMA foreign_key_check").fetchall()
    finally:
        db.close()


def test_profile_rename_and_shared_review_first_writer_owns_edits():
    first, second = account("teacher1", "teacher"), account("teacher2", "teacher")
    user = account("student")
    for teacher in (first, second):
        cls = run(teacher, "createClass", name="7В")
        run(user, "joinClass", code=cls["code"])
    reject(user, "rename", name="   ")
    reject(first, "rename", name="x" * 81)
    renamed = run(user, "rename", name=" Әлия ", id=first["user"]["id"])
    assert renamed["user"] == user["user"] | {"name": "Әлия"}
    assert state(first)["students"][0]["name"] == "Әлия"
    assert state(first)["user"]["name"] == "teacher1"
    run(first, "rename", name="Жанар")
    assert {c["teacherName"] for c in state(user)["classes"]} == {"Жанар", "teacher2"}
    attempt = run(user, "submit", **ANSWER)["id"]

    def save(teacher):
        try:
            run(teacher, "review", id=attempt, review=REVIEW | {"teacherId": "ignored"})
            return True
        except school.Error:
            return False

    with ThreadPoolExecutor(max_workers=2) as pool:
        saved = list(pool.map(save, (first, second)))
    assert sorted(saved) == [False, True]
    owner, reader = (first, second) if saved[0] else (second, first)
    expected = REVIEW | {"teacherId": owner["user"]["id"]}
    assert state(reader)["attempts"][0]["review"] == expected
    reject(reader, "review", id=attempt, review=expected | {"grade": 1})
    run(owner, "review", id=attempt, review=REVIEW | {"grade": 10})
    for viewer in (owner, reader, user):
        assert state(viewer)["attempts"][0]["review"] == expected | {"grade": 10}
