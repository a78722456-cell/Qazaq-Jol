"""Qazaq Jol local school account store. Each operation is one SQLite transaction."""
import datetime
import hashlib
import hmac
import json
from pathlib import Path
import re
import secrets
import sqlite3
import time
import unicodedata


DB = Path(__file__).resolve().parent / "private" / "school.db"
SESSION_SECONDS = 7 * 24 * 3600
FIELD_LABELS = {
    "login": "Логин", "name": "Имя или название", "title": "Заголовок",
    "kind": "Тип урока", "place": "Задание", "prompt": "Вопрос", "source": "Исходный текст",
    "example": "Пример ответа", "transcript": "Расшифровка", "tip": "Совет", "issue": "Замечание",
    "code": "Код класса", "due": "Срок", "id": "Ответ", "classId": "Класс",
    "studentId": "Ученик", "assignmentId": "Домашнее задание", "scenarioId": "Сценарий",
    "lessonId": "Урок", "mimeType": "Тип записи",
}
SCHEMA = """
CREATE TABLE IF NOT EXISTS users(
    id TEXT PRIMARY KEY, name TEXT NOT NULL, login TEXT NOT NULL UNIQUE,
    role TEXT NOT NULL CHECK(role IN ('student','teacher')),
    salt BLOB NOT NULL, digest BLOB NOT NULL, trialDone INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS sessions(
    tokenHash BLOB PRIMARY KEY, userId TEXT NOT NULL REFERENCES users(id), expires INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS classes(
    id TEXT PRIMARY KEY, name TEXT NOT NULL, code TEXT UNIQUE NOT NULL,
    teacherId TEXT NOT NULL REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS members(
    classId TEXT NOT NULL REFERENCES classes(id), studentId TEXT NOT NULL REFERENCES users(id),
    confirmed INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(classId, studentId)
);
CREATE TABLE IF NOT EXISTS lessons(
    id TEXT PRIMARY KEY, teacherId TEXT NOT NULL REFERENCES users(id),
    title TEXT NOT NULL, kind TEXT NOT NULL, prompt TEXT NOT NULL, source TEXT NOT NULL, example TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS assignments(
    id TEXT PRIMARY KEY, classId TEXT NOT NULL REFERENCES classes(id),
    studentId TEXT REFERENCES users(id), lessonId TEXT NOT NULL REFERENCES lessons(id),
    due TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS attempts(
    id TEXT PRIMARY KEY, studentId TEXT NOT NULL REFERENCES users(id), place TEXT NOT NULL,
    time INTEGER NOT NULL, transcript TEXT NOT NULL, auto TEXT NOT NULL, review TEXT,
    assignmentId TEXT REFERENCES assignments(id), scenarioId TEXT, stop INTEGER, prompt TEXT NOT NULL,
    example TEXT NOT NULL, durationMs INTEGER NOT NULL, mimeType TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS recordings(
    attemptId TEXT PRIMARY KEY REFERENCES attempts(id), audio BLOB NOT NULL
);
CREATE TABLE IF NOT EXISTS shared(
    attemptId TEXT NOT NULL REFERENCES attempts(id), teacherId TEXT NOT NULL REFERENCES users(id),
    PRIMARY KEY(teacherId, attemptId)
);
CREATE INDEX IF NOT EXISTS membership_by_student ON members(studentId, confirmed);
CREATE INDEX IF NOT EXISTS attempts_by_student ON attempts(studentId, time);
CREATE INDEX IF NOT EXISTS assignments_by_class ON assignments(classId);
PRAGMA user_version = 1;
"""


class Error(Exception):
    """Safe, user-facing error. Never pass raw database messages to the caller."""


class SessionError(Error):
    """Authentication expired or this tab still belongs to a different account."""


def text(data, key, limit, required=True):
    value = data.get(key, "")
    if not isinstance(value, str) or "\x00" in value:
        raise Error("Проверьте формат текстовых полей.")
    value = value.strip()
    if len(value) > limit or (required and not value):
        raise Error(f"Проверьте поле «{FIELD_LABELS[key]}». Допустимо до {limit} символов.")
    return value


def login_name(data):
    login = unicodedata.normalize("NFKC", text(data, "login", 64)).casefold()
    if not re.fullmatch(r"[\w.@-]{3,64}", login):
        raise Error("Логин от 3 до 64 символов. Разрешены буквы, цифры и . _ @ -")
    return login


def integer(value, low, high):
    return type(value) is int and low <= value <= high


def encode(value):
    if not isinstance(value, dict):
        raise Error("Проверьте формат результата.")
    try:
        raw = json.dumps(value, allow_nan=False, ensure_ascii=False, separators=(",", ":"))
    except (TypeError, ValueError, RecursionError):
        raise Error("Не удалось прочитать результат.") from None
    if len(raw.encode("utf-8")) > 256_000:
        raise Error("Слишком большой результат.")
    return raw


def new_id():
    return secrets.token_hex(16)


def token_hash(token):
    if not isinstance(token, str) or not 1 <= len(token) <= 128:
        raise SessionError("Войдите в аккаунт.")
    return hashlib.sha256(token.encode("utf-8")).digest()


def password_hash(password, salt):
    return hashlib.scrypt(password.encode("utf-8"), salt=salt, n=32768, r=8, p=1,
                          maxmem=64 * 1024 * 1024, dklen=32)


def user_info(row):
    return {"id": row["id"], "name": row["name"], "role": row["role"],
            "login": row["login"], "trialDone": bool(row["trialDone"])}


def authenticate(db, op, data):
    login = login_name(data)
    password = data.get("password")
    if not isinstance(password, str) or not password.strip() or not 8 <= len(password) <= 256:
        raise Error("Пароль должен содержать от 8 до 256 символов.")
    if op == "register":
        role = data.get("role")
        if role not in ("student", "teacher"):
            raise Error("Выберите роль ученика или учителя.")
        name = text(data, "name", 80)
        salt = secrets.token_bytes(16)
        digest = password_hash(password, salt)
        try:
            db.execute("INSERT INTO users(id,name,login,role,salt,digest) VALUES(?,?,?,?,?,?)",
                       (new_id(), name, login, role, salt, digest))
        except sqlite3.IntegrityError:
            raise Error("Этот логин уже занят.") from None
    row = db.execute("SELECT * FROM users WHERE login=?", (login,)).fetchone()
    if op == "login":
        digest = password_hash(password, row["salt"] if row else bytes(16))
        if not row or not hmac.compare_digest(digest, row["digest"]):
            raise Error("Неверный логин или пароль.")
    token = secrets.token_urlsafe(32)
    now = int(time.time())
    db.execute("DELETE FROM sessions WHERE expires<=?", (now,))
    db.execute("INSERT INTO sessions VALUES(?,?,?)", (token_hash(token), row["id"], now + SESSION_SECONDS))
    return {"token": token, "user": user_info(row)}


def owned_class(db, uid, data):
    cid = text(data, "classId", 64)
    if not db.execute("SELECT 1 FROM classes WHERE id=? AND teacherId=?", (cid, uid)).fetchone():
        raise Error("Класс недоступен.")
    return cid


def create_class(db, uid, data):
    cid = new_id()
    name = text(data, "name", 80)
    alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    for _ in range(5):
        code = "".join(secrets.choice(alphabet) for _ in range(8))
        added = db.execute("INSERT OR IGNORE INTO classes VALUES(?,?,?,?)", (cid, name, code, uid))
        if added.rowcount:
            return {"ok": True, "id": cid, "code": code}
    raise Error("Не удалось создать код класса. Попробуйте ещё раз.")


def invite(db, uid, data):
    cid = owned_class(db, uid, data)
    student = db.execute("SELECT id FROM users WHERE login=? AND role='student'",
                         (login_name(data),)).fetchone()
    if not student:
        raise Error("Ученик с таким логином не найден.")
    added = db.execute("INSERT OR IGNORE INTO members VALUES(?,?,0)", (cid, student["id"]))
    if not added.rowcount:
        raise Error("Ученик уже в классе или приглашён.")
    return {"ok": True, "id": cid}


def join(db, uid, data):
    code = text(data, "code", 32).upper()
    row = db.execute("SELECT id FROM classes WHERE code=?", (code,)).fetchone()
    if not row:
        raise Error("Проверьте код класса.")
    db.execute("""INSERT INTO members VALUES(?,?,1)
                  ON CONFLICT(classId,studentId) DO UPDATE SET confirmed=1""", (row["id"], uid))
    return {"ok": True, "id": row["id"]}


def create_lesson(db, uid, data):
    kind = data.get("kind")
    if kind not in ("route", "speech", "retell", "map", "opinion", "greeting"):
        raise Error("Выберите тип урока.")
    lid = new_id()
    db.execute("INSERT INTO lessons VALUES(?,?,?,?,?,?,?)",
               (lid, uid, text(data, "title", 160), kind, text(data, "prompt", 3000),
                text(data, "source", 12000, kind == "retell"), text(data, "example", 12000, False)))
    return {"ok": True, "id": lid}


def assign(db, uid, data):
    cid = owned_class(db, uid, data)
    lid = text(data, "lessonId", 64)
    if not db.execute("SELECT 1 FROM lessons WHERE id=? AND teacherId=?", (lid, uid)).fetchone():
        raise Error("Урок недоступен.")
    sid = data.get("studentId")
    if sid is not None:
        sid = text(data, "studentId", 64)
        if not db.execute("SELECT 1 FROM members WHERE classId=? AND studentId=? AND confirmed=1",
                          (cid, sid)).fetchone():
            raise Error("Ученик ещё не вступил в этот класс.")
    due = text(data, "due", 10, False)
    if due:
        try:
            if datetime.date.fromisoformat(due).isoformat() != due:
                raise ValueError()
        except ValueError:
            raise Error("Проверьте дату сдачи задания.") from None
    aid = new_id()
    db.execute("INSERT INTO assignments VALUES(?,?,?,?,?)", (aid, cid, sid, lid, due))
    return {"ok": True, "id": aid}


STUDENT_TASKS = """
    SELECT a.* FROM assignments a JOIN members m ON a.classId=m.classId
    WHERE m.studentId=:uid AND m.confirmed=1 AND (a.studentId IS NULL OR a.studentId=:uid)
"""
TEACHER_TASKS = """
    SELECT a.* FROM assignments a JOIN classes c ON c.id=a.classId WHERE c.teacherId=:uid
"""
TEACHER_ATTEMPTS = """
    SELECT a.* FROM attempts a JOIN shared s ON s.attemptId=a.id WHERE s.teacherId=:uid
"""
OWN_ATTEMPTS = "SELECT * FROM attempts WHERE studentId=:uid"


def submit(db, user, data):
    uid = user["id"]
    scenario = text(data, "scenarioId", 120) if data.get("scenarioId") is not None else None
    trial = data.get("trial", False)
    aid = data.get("assignmentId")
    if type(trial) is not bool or (trial and (scenario != "library" or aid is not None)):
        raise Error("Пробный ответ доступен только для маршрута в библиотеку.")
    if not user["trialDone"] and not trial:
        raise Error("Сначала пройдите пробное задание о библиотеке.")
    if aid is not None:
        aid = text(data, "assignmentId", 64)
        row = db.execute(f"""SELECT l.title,l.prompt,l.example FROM ({STUDENT_TASKS}) a
                             JOIN lessons l ON l.id=a.lessonId WHERE a.id=:aid""",
                         {"uid": uid, "aid": aid}).fetchone()
        if not row:
            raise Error("Задание недоступно.")
        place, prompt, example = row
    else:
        place = text(data, "place", 160)
        prompt = text(data, "prompt", 3000)
        example = text(data, "example", 12000, False)
    stop = data.get("stop")
    if stop is not None and not integer(stop, 0, 70):
        raise Error("Проверьте номер остановки.")
    duration = data.get("durationMs")
    if type(duration) not in (float, int) or not 0 < duration <= 60_000:
        raise Error("Ответ должен длиться не больше минуты.")
    audio = data.get("audio")
    if not isinstance(audio, bytes) or not 0 < len(audio) <= 12_000_000:
        raise Error("Нужна аудиозапись до 12 МБ.")
    mime = text(data, "mimeType", 100).lower()
    if not re.fullmatch(r"audio/(?:wav|webm(?:;\s*codecs=opus)?|mp4|mpeg|ogg(?:;\s*codecs=opus)?)", mime):
        raise Error("Формат аудио не поддерживается.")
    transcript = text(data, "transcript", 5000)
    auto = encode(data.get("auto", {}))
    attempt = new_id()
    db.execute("""INSERT INTO attempts(id,studentId,place,time,transcript,auto,assignmentId,
                  scenarioId,stop,prompt,example,durationMs,mimeType) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)""",
               (attempt, uid, place, time.time_ns() // 1_000_000, transcript, auto, aid,
                scenario, stop, prompt, example, max(1, round(duration)), mime))
    db.execute("INSERT INTO recordings VALUES(?,?)", (attempt, audio))
    # Snapshot recipients now. Joining another class must not expose older recordings.
    db.execute("""INSERT INTO shared
                  SELECT DISTINCT ?, c.teacherId FROM classes c JOIN members m ON m.classId=c.id
                  WHERE m.studentId=? AND m.confirmed=1 AND
                        (? IS NULL OR c.id=(SELECT classId FROM assignments WHERE id=?))""",
               (attempt, uid, aid, aid))
    if trial:
        db.execute("UPDATE users SET trialDone=1 WHERE id=?", (uid,))
    return {"ok": True, "id": attempt}


def review(db, uid, data):
    attempt = text(data, "id", 64)
    # call() holds BEGIN IMMEDIATE across this check and the update. The first
    # reviewer keeps editing rights even if two teachers save at the same time.
    existing = db.execute("""SELECT a.review FROM attempts a
                             JOIN shared s ON s.attemptId=a.id
                             WHERE a.id=? AND s.teacherId=?""", (attempt, uid)).fetchone()
    if not existing:
        raise Error("Ответ недоступен.")
    if existing["review"] and json.loads(existing["review"]).get("teacherId") != uid:
        raise Error("Эту работу уже проверил другой учитель. Доступен только просмотр.")
    r = data.get("review")
    if not isinstance(r, dict):
        raise Error("Заполните проверку ответа.")
    scores, grade = r.get("scores"), r.get("grade")
    if not (isinstance(scores, list) and len(scores) == 3 and all(integer(n, 0, 2) for n in scores)
            and integer(grade, 1, 10)):
        raise Error("Укажите три балла от 0 до 2 и оценку от 1 до 10.")
    issues = r.get("issues", [])
    if not isinstance(issues, list) or len(issues) > 30:
        raise Error("Проверьте список замечаний.")
    checked = {"teacherId": uid, "scores": scores, "grade": grade, "tip": text(r, "tip", 1000),
               "transcript": text(r, "transcript", 5000, False),
               "issues": [text({"issue": item}, "issue", 160) for item in issues]}
    db.execute("UPDATE attempts SET review=? WHERE id=?", (encode(checked), attempt))
    return {"ok": True, "id": attempt}


def recording(db, user, data):
    query = TEACHER_ATTEMPTS if user["role"] == "teacher" else OWN_ATTEMPTS
    row = db.execute(f"""SELECT r.audio,a.mimeType FROM ({query}) a
                         JOIN recordings r ON r.attemptId=a.id WHERE a.id=:id""",
                     {"uid": user["id"], "id": text(data, "id", 64)}).fetchone()
    if not row:
        raise Error("Запись недоступна.")
    return dict(row)


def state(db, user):
    params = {"uid": user["id"]}
    teacher = user["role"] == "teacher"

    def rows(query):
        return [dict(row) for row in db.execute(query, params)]

    invitations = []
    students = []
    if teacher:
        classes = rows("SELECT id,name,code FROM classes WHERE teacherId=:uid ORDER BY rowid")
        by_id = {c["id"]: c for c in classes}
        for item in classes:
            item.update(studentIds=[], pendingLogins=[])
        people = {}
        for row in rows("""SELECT u.id,u.name,u.login,m.classId,m.confirmed FROM members m
                           JOIN users u ON m.studentId=u.id JOIN classes c ON c.id=m.classId
                           WHERE c.teacherId=:uid ORDER BY u.name"""):
            cls = by_id[row.pop("classId")]
            if row.pop("confirmed"):
                cls["studentIds"].append(row["id"])
                people[row["id"]] = row
            else:
                cls["pendingLogins"].append(row["login"])
        students = list(people.values())
        lesson_filter = "teacherId=:uid"
    else:
        classes = rows("""SELECT c.id,c.name,c.code,t.name AS teacherName FROM members m
                          JOIN classes c ON c.id=m.classId JOIN users t ON t.id=c.teacherId
                          WHERE m.studentId=:uid AND m.confirmed=1 ORDER BY c.rowid""")
        for item in classes:
            item["studentIds"] = [user["id"]]
        invitations = rows("""SELECT c.id AS classId,c.name,c.code,t.name AS teacherName FROM members m
                              JOIN classes c ON c.id=m.classId JOIN users t ON t.id=c.teacherId
                              WHERE m.studentId=:uid AND m.confirmed=0 ORDER BY c.rowid""")
        lesson_filter = f"id IN (SELECT lessonId FROM ({STUDENT_TASKS}))"
    lessons = rows(f"SELECT id,title,kind,prompt,source,example FROM lessons WHERE {lesson_filter} ORDER BY rowid")
    assignments = rows((TEACHER_TASKS if teacher else STUDENT_TASKS) + " ORDER BY a.rowid DESC")
    attempts = rows((TEACHER_ATTEMPTS + " ORDER BY a.rowid DESC" if teacher else
                     OWN_ATTEMPTS + " ORDER BY rowid DESC"))
    for item in attempts:
        item["auto"] = json.loads(item["auto"])
        if item["review"] is not None:
            item["review"] = json.loads(item["review"])
    return dict(user=user_info(user), classes=classes, students=students, lessons=lessons,
                assignments=assignments, attempts=attempts, invitations=invitations)


def dispatch(db, op, data, token, expected_user=None):
    if op in ("register", "login"):
        return authenticate(db, op, data)
    digest = token_hash(token)
    user = db.execute("""SELECT u.id,u.name,u.role,u.login,u.trialDone FROM sessions s
                         JOIN users u ON s.userId=u.id WHERE s.tokenHash=? AND s.expires>?""",
                      (digest, int(time.time()))).fetchone()
    if not user:
        raise SessionError("Сеанс завершён. Войдите снова.")
    if expected_user is not None and expected_user != user["id"]:
        raise SessionError("В другой вкладке изменился аккаунт. Откройте страницу заново.")
    if op == "logout":
        db.execute("DELETE FROM sessions WHERE tokenHash=?", (digest,))
        return {"ok": True}
    if op == "state":
        return state(db, user)
    if op == "rename":
        name = text(data, "name", 80)
        db.execute("UPDATE users SET name=? WHERE id=?", (name, user["id"]))
        return {"ok": True, "id": user["id"], "user": user_info(user) | {"name": name}}
    if op == "audio":
        return recording(db, user, data)
    if user["role"] == "student":
        if op == "game":
            if not user["trialDone"]:
                raise Error("Сначала пройди пробный урок.")
            import games
            try:
                return games.game(db, user["id"], data)
            except games.GameError as exc:
                raise Error(str(exc)) from None
        if op == "joinClass":
            return join(db, user["id"], data)
        if op == "submit":
            return submit(db, user, data)
    else:
        operations = {"createClass": create_class, "createLesson": create_lesson,
                      "addStudent": invite, "assign": assign, "review": review}
        if op in operations:
            return operations[op](db, user["id"], data)
    raise Error("Действие недоступно для этого аккаунта.")


def call(op, data, token=None, expected_user=None):
    if not isinstance(op, str) or not isinstance(data, dict):
        raise Error("Неверный формат запроса.")
    try:
        DB.parent.mkdir(exist_ok=True, parents=True, mode=0o700)
        db = sqlite3.connect(DB, timeout=10)
        try:
            db.row_factory = sqlite3.Row
            db.execute("PRAGMA foreign_keys=ON")
            if db.execute("PRAGMA user_version").fetchone()[0] == 0:
                db.executescript(SCHEMA)
            with db:
                db.execute("BEGIN" if op in ("state", "audio") else "BEGIN IMMEDIATE")
                return dispatch(db, op, data, token, expected_user)
        finally:
            db.close()
    except (sqlite3.Error, OSError):
        raise Error("Не удалось открыть школьный журнал. Повторите попытку.") from None
    except (UnicodeError, ValueError, OverflowError):
        raise Error("Проверьте формат данных.") from None
