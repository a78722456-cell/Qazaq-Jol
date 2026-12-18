"""Private one-line JSON protocol over the Rust parent's pipes."""
import base64
import json
import os
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from rubric import TASKS, CRITERIA, assess
from journey import JOURNEYS, suggestions
from short_answers import PROMPTS


def locate_suggestions(response):
    """Locate the actual heard span, with no guessing if timestamps diverge."""
    text = response["text"]
    spans = []
    cursor = 0
    for word in response["words"]:
        token = word["word"].strip()
        while cursor < len(text) and text[cursor].isspace():
            cursor += 1
        if not token or not text.startswith(token, cursor):
            return
        spans.append((cursor, cursor + len(token), word))
        cursor += len(token)
    for choice in response["suggestions"]:
        a = choice["offset"]
        b = a + len(choice["quote"])
        hits = [word for lo, hi, word in spans if lo < b and hi > a]
        if hits:
            choice.update(start=hits[0]["start"], end=hits[-1]["end"])


def dispatch(req, lab):
    op = req["op"]
    if op == "tasks":
        if not lab and os.getenv("SOYLE_COURSE") == "demo":
            return {"tasks": {"route": TASKS["route"], **PROMPTS}, "criteria": CRITERIA, "course": "demo"}
        if not lab and os.getenv("SOYLE_COURSE") == "travel":
            return {"tasks": JOURNEYS, "criteria": CRITERIA, "course": "travel"}
        return {"tasks": TASKS, "criteria": CRITERIA}
    if lab:
        if op != "gemini":
            raise ValueError()
        from gemini import evaluate
        return evaluate(req)
    if op == "warmup":
        import speech
        return speech.warmup()
    if op == "speech":
        try:
            import speech
            response = speech.recognize(base64.b64decode(req["pcm"], validate=True))
        except Exception as exc:
            print("ASR failure:", type(exc).__name__, file=sys.stderr)
            return {"text": "", "words": [], "suggestions": [], "note": "Модель недоступна. Можно ввести расшифровку вручную."}
        response["suggestions"] = suggestions(req.get("task"), response["text"])
        if response["suggestions"]:
            locate_suggestions(response)
            response["note"] = "Сверь названия с записью. " + response["note"]
        return response
    if op == "score":
        task, text = req["task"], req["text"]
        return {"task": task, "text": text, **assess(task, text)}
    raise ValueError()


def run():
    lab = sys.argv[1:] == ["--lab"]
    for line in sys.stdin:
        try:
            reply = dispatch(json.loads(line), lab)
        except Exception:
            reply = {"error": "Ошибка обработки. Проверьте настройки сервиса."}
        print(json.dumps(reply, ensure_ascii=False), flush=True)
        del line, reply


if __name__ == "__main__":
    run()
