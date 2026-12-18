"""Qazaq Jol entry point. Only the speech worker is shared with the Rust trainer."""
from contextlib import contextmanager
import base64
import http.client
from http.cookies import CookieError, SimpleCookie
import io
import json
import os
import subprocess
import sys
import time
import wave
from http.server import ThreadingHTTPServer
from threading import Lock
from urllib.parse import urlsplit

from park_demo import BUILD, HOME, PRIVATE, Handler
import school
from oral_feedback import evaluate

PORT = 8771
SPEECH_PORT = 8768
_speech_slot = Lock()
DEMO_CLIPS = ("route-09", "route-10", "opinion-02", "opinion-03", "opinion-05", "greeting-07")


def transcribe_demo(clip):
    if clip not in DEMO_CLIPS:
        raise ValueError()
    with wave.open(str(PRIVATE / (clip + ".wav")), "rb") as wav:
        if (wav.getnchannels(), wav.getsampwidth(), wav.getframerate()) != (1, 2, 16000):
            raise ValueError()
        pcm = wav.readframes(960000)
    result = speech_request(pcm)
    text = str(result.get("text") or "").strip()
    if not text:
        raise OSError("No speech recognized")
    feedback = evaluate(clip.split("-")[0], text)
    reference = (PRIVATE / (clip + ".txt")).read_text(encoding="utf-8-sig").strip()
    return dict(clip=clip, text=text, reference=reference, feedback=feedback)


def assessment(data):
    fields = [data.get(k, "") for k in ("task", "text", "prompt", "source", "example")]
    if (not all(isinstance(v, str) and len(v) <= size for v, size in
                zip(fields, (40, 5000, 3000, 12000, 12000)))
            or fields[0] not in {"route", "opinion", "greeting", "speech", "map", "retell", "word"}):
        raise ValueError()
    return evaluate(*fields)


def school_request(op, obj, token, expected_user=None):
    if op == "submit":
        context = school.call("state", {}, token, expected_user)
        payload = obj.pop("pcm", None)
        if not isinstance(payload, str):
            raise ValueError()
        pcm = base64.b64decode(payload, validate=True)
        if not 16000 <= len(pcm) <= 1920000 or len(pcm) % 2:
            raise ValueError()
        sound = io.BytesIO()
        with wave.open(sound, "wb") as output:
            output.setparams((1, 2, 16000, 0, "NONE", "NONE"))
            output.writeframes(pcm)
        obj.update(audio=sound.getvalue(), mimeType="audio/wav", durationMs=round(len(pcm)/32))
        text = obj.get("transcript")
        if not isinstance(text, str) or not text.strip():
            raise school.Error("Сначала проверь расшифровку ответа.")
        activity = obj.get("scenarioId")
        if activity is not None and not isinstance(activity, str):
            raise ValueError()
        task = {"library": "route", "atyrau": "opinion", "holiday": "greeting",
                "retell": "retell"}.get(activity, "speech" if activity else "map")
        source = obj.pop("source", "")
        if activity == "game" and str(obj.get("place","")).startswith("Сөз тап · "):
            from games import WORDS
            target = obj["place"].split(" · ",1)[1]
            if target not in WORDS:
                raise ValueError()
            task = "word"
            obj["example"] = target
        if obj.get("assignmentId"):
            assignment = next((r for r in context["assignments"] if r["id"] == obj["assignmentId"]), None)
            if not assignment:
                raise ValueError()
            lesson = next(r for r in context["lessons"] if r["id"] == assignment["lessonId"])
            task, source = lesson["kind"], lesson["source"]
            obj.update(prompt=lesson["prompt"], example=lesson["example"])
        obj["auto"] = assessment(dict(task=task, text=text, prompt=obj.get("prompt", ""),
                                      source=source, example=obj.get("example", "")))
    result = school.call(op, obj, token, expected_user)
    if op == "submit":
        result["auto"] = obj["auto"]
    return result


def speech_request(pcm):
    from asr_refine import recognize
    # Rust accepts one utterance at a time. Queue local lesson requests
    # briefly without blocking the separate CPU game recognizer.
    if not _speech_slot.acquire(timeout=2):
        raise OSError("Speech worker busy")
    try:
        return recognize(pcm, worker_transcribe)
    finally:
        _speech_slot.release()


def worker_transcribe(pcm):
    # Another local client may be using the shared worker. Retry only an
    # explicit refusal before processing, never a lost or malformed reply.
    for delay in (.05, .1, .2, .3, .4, None):
        result = _try_transcribe(pcm)
        if result is not None:
            return result
        if delay is not None:
            time.sleep(delay)
    raise OSError("Speech worker busy")


def _try_transcribe(pcm):
    conn = http.client.HTTPConnection("127.0.0.1", SPEECH_PORT, timeout=70)
    try:
        conn.request("POST", "/api/audio", pcm, {
            "Content-Type": "application/octet-stream", "X-Soyle": "1",
        })
        response = conn.getresponse()
        if response.status == 429:
            return None
        if response.status != 200:
            raise OSError("Speech service unavailable")
        parsed = json.loads(response.read())
        return {k: parsed[k] for k in ("text", "note", "ms", "model", "words") if k in parsed}
    finally:
        conn.close()


class Atlas(Handler):
    clips = {stem: stem for stem in DEMO_CLIPS}

    def school_api(self, op, obj):
        # Only the loopback HTTP server uses this cookie. Scope it to the school API.
        jar = SimpleCookie()
        try:
            jar.load(self.headers.get("Cookie", ""))
        except CookieError:
            jar.clear()
        name = "qj_school_" + str(self.server.server_port)
        token = jar[name].value if name in jar else None
        attrs = "; HttpOnly; SameSite=Strict; Path=/api/school/"
        cookie = None
        if op in ("login", "register"):
            result = school_request(op, obj, None)
            cookie = name + "=" + result.pop("token") + attrs
            if obj.get("remember", True) is True:
                cookie += "; Max-Age=" + str(school.SESSION_SECONDS)
        elif op == "session":
            try:
                result = school_request("state", {}, token) if token else {"user": None}
            except school.SessionError:
                result = {"user": None}
        else:
            expected = self.headers.get("X-QJ-User", "")
            result = school_request(op, obj, token, expected)
            if op == "logout":
                cookie = name + "=" + attrs + "; Max-Age=0"
            if op == "audio":
                return self.reply(result["audio"], result["mimeType"])
        return self.reply(json.dumps(result, ensure_ascii=False).encode(), cookie=cookie)

    def asset(self, file):
        if file == BUILD / "jury.html" and urlsplit(self.path).query != "examples=1":
            page = (HOME / "qazaq-jol" / "src" / "demo" / "voices.html").read_text(encoding="utf8")
            return page.replace("/*CLIPS*/", json.dumps(DEMO_CLIPS)).encode()
        data = super().asset(file)
        if file == BUILD / "index.html":
            return data.replace(b'<html lang="ru">', b'<html lang="ru" data-local-asr data-school>', 1)
        return data

    def page_path(self, path):
        return "/index.html" if path == "/" else path

    def do_POST(self):
        if (not self.local_host() or self.headers.get("Origin") != "http://" + self.headers["Host"]
                or self.headers.get("X-Soyle") != "1"):
            return self.send_error(403)
        path = urlsplit(self.path).path
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if path == "/api/game/command":
                if self.headers.get_content_type() != "application/octet-stream":
                    return self.send_error(415)
                if length != 0 and (not 6400 <= length <= 64000 or length % 2):
                    return self.send_error(422)
                from runner_voice import runner_request
                mode = self.headers.get("X-Runner")
                result = runner_request(self.rfile.read(length), speech_request,
                                        gate=mode=="gate", preview=mode=="preview")
            elif path == "/api/transcribe":
                if self.headers.get_content_type() != "application/octet-stream":
                    return self.send_error(415)
                if not 16000 <= length <= 1920000 or length % 2:
                    return self.send_error(422)
                result = speech_request(self.rfile.read(length))
            elif path in ("/api/feedback", "/api/demo/transcribe") or path.startswith("/api/school/"):
                limit = 2800000 if path == "/api/school/submit" else 150000
                if not 0 < length <= limit or self.headers.get_content_type() != "application/json":
                    return self.send_error(422)
                obj = json.loads(self.rfile.read(length))
                if not isinstance(obj, dict):
                    return self.send_error(422)
                if path == "/api/demo/transcribe":
                    result = transcribe_demo(obj.get("clip"))
                elif path == "/api/feedback":
                    result = assessment(obj)
                else:
                    op = path.removeprefix("/api/school/")
                    return self.school_api(op, obj)
            else:
                return self.send_error(404)
        except school.SessionError as exc:
            return self.reply(json.dumps({"error": str(exc)}).encode(), status=401)
        except school.Error as exc:
            return self.reply(json.dumps({"error": str(exc)}).encode(), status=422)
        except (ValueError, StopIteration, wave.Error, EOFError):
            return self.send_error(422)
        except (OSError, http.client.HTTPException):
            return self.send_error(503)
        self.reply(json.dumps(result, ensure_ascii=False).encode())

    def reply(self, data, mime="application/json", status=200, cookie=None):
        self.send_response(status)
        if cookie is not None:
            self.send_header("Set-Cookie", cookie)
        self.send_header("Content-Type", mime)
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)


@contextmanager
def local_speech():
    """Use the warm process when available. Stop only a process we launched."""
    conn = http.client.HTTPConnection("127.0.0.1", SPEECH_PORT, timeout=3)
    child = None
    try:
        try:
            conn.request("GET", "/api/tasks")
            res = conn.getresponse()
            if res.status != 200 or "route" not in json.loads(res.read()).get("tasks", {}):
                raise RuntimeError("Port 8768 is occupied by another service.")
        except ConnectionRefusedError:
            binary = HOME / "target" / "quality" / "release" / "soyle.exe"
            env = dict(os.environ, SOYLE_PORT=str(SPEECH_PORT), ASR_MODEL="gigaam-large",
                       SOYLE_COURSE="standard", ASR_DEVICE="auto")
            child = subprocess.Popen([binary], cwd=HOME, env=env, stdout=subprocess.DEVNULL)
            for _ in range(100):
                if child.poll() is not None:
                    raise RuntimeError("Soyle failed to start.")
                try:
                    conn.close()
                    conn.request("GET", "/api/tasks")
                    if conn.getresponse().status == 200:
                        break
                except ConnectionRefusedError:
                    time.sleep(.1)
            else:
                raise TimeoutError("Soyle startup timed out.")
        yield
    finally:
        conn.close()
        if child is not None and child.poll() is None:
            child.terminate()
            child.wait(timeout=5)


class AtlasServer(ThreadingHTTPServer):
    # Windows can otherwise let a second process listen on the same port.
    allow_reuse_address = os.name != "nt"


def atlas_running():
    """Do not open another application that happens to use this port."""
    conn = http.client.HTTPConnection("127.0.0.1", PORT, timeout=3)
    try:
        conn.request("GET", "/")
        response = conn.getresponse()
        if response.status != 200:
            return False
        header = response.read(4 * 1024 * 1024)[:1024]
        return b"data-local-asr data-school" in header and b"<title>Qazaq Jol" in header
    except (OSError, http.client.HTTPException):
        return False
    finally:
        conn.close()


def show_site(open_browser):
    url = f"http://127.0.0.1:{PORT}/"
    print(url, flush=True)
    if open_browser and os.environ.get("QAZAQ_JOL_NO_BROWSER") != "1":
        import webbrowser
        if not webbrowser.open(url):
            print("Open the address above in Chrome or Edge.", flush=True)


def main(open_browser=False):
    if not (BUILD / "index.html").is_file():
        raise SystemExit("Build qazaq-jol first.")
    try:
        server = AtlasServer(("127.0.0.1", PORT), Atlas)
    except OSError as exc:
        if atlas_running():
            print("Qazaq Jol is already running. Using the existing window.")
            show_site(open_browser)
            return
        raise SystemExit(f"Cannot start Qazaq Jol on port {PORT}: {exc}") from exc
    with server, local_speech():
        print("Keep this window open. Press Ctrl+C to stop.")
        show_site(open_browser)
        server.serve_forever()


if __name__ == "__main__":
    try:
        main(open_browser="--open" in sys.argv)
    except KeyboardInterrupt:
        pass
