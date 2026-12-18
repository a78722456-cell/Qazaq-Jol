"""Local-only jury page. Keep volunteer audio and transcripts out of the static build."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import re
from pathlib import Path
from urllib.parse import urlsplit

from rubric import assess

HOME = Path(__file__).resolve().parent
BUILD = HOME / "qazaq-jol" / "dist"
PRIVATE = HOME / "private"
PORT = 8770
CLIPS = {"R01": "route-09", "R02": "route-10"}
STATIC = {
    "/runner.html": "runner.html",
    "/": "jury.html", "/jury.html": "jury.html", "/classic.html": "classic.html",
    "/index.html": "index.html", "/jury.js": "jury.js",
    "/embed/qazaq-jol.js": "embed/qazaq-jol.js", "/embed/balkhash.json": "embed/balkhash.json",
}
MIME = {".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
        ".json": "application/json", ".wav": "audio/wav", ".mp3": "audio/mpeg"}


def recordings():
    files, rows = {}, {}
    for key, stem in CLIPS.items():
        transcript = (PRIVATE / (stem + ".txt")).read_text(encoding="utf-8-sig").strip()
        row = assess("route", transcript)
        expected = {"R01": "Пропуск ориентира", "R02": "Порядок действий"}
        if row["kind"] != expected[key]:
            raise ValueError("Recording does not match its example")
        files[key] = stem + ".wav"
        rows[key] = {"transcript": transcript, "quote": row["quote"],
                     "scores": row["scores"], "tip": row["tip"],
                     "note": "№ 10 · Последнее слово слышно неясно" if "(?)" in transcript
                     else "№ 9 · Подготовленный разбор"}
    return ("window.juryRecordings=" + json.dumps(files) +
            ";window.localReviews=" + json.dumps(rows) + ";").encode()


class Handler(BaseHTTPRequestHandler):
    clips = CLIPS

    def local_host(self):
        port = self.server.server_port
        return self.headers.get("Host") in (f"127.0.0.1:{port}", f"localhost:{port}")

    def do_GET(self):
        if not self.local_host():
            return self.send_error(403)
        if self.headers.get("Sec-Fetch-Site") not in (None, "same-origin", "none"):
            return self.send_error(403)
        path = self.page_path(urlsplit(self.path).path)
        audio = {"/audio/" + stem + ".wav": stem + ".wav" for stem in self.clips.values()}
        try:
            if path == "/recordings.js":
                data, suffix = recordings(), ".js"
            elif re.fullmatch(r"/voice/[0-9a-f]{16}\.mp3", path):
                data, suffix = (BUILD / path[1:]).read_bytes(), ".mp3"
            elif path in STATIC or path in audio:
                file = BUILD / STATIC[path] if path in STATIC else PRIVATE / audio[path]
                data, suffix = self.asset(file), file.suffix
            else:
                return self.send_error(404)
        except (OSError, ValueError):
            return self.send_error(404)
        self.send_response(200)
        self.send_header("Content-Type", MIME[suffix])
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(data)

    def page_path(self, path):
        return path

    def asset(self, file):
        return file.read_bytes()


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", PORT), Handler) as server:
        print(f"http://127.0.0.1:{PORT}/jury.html", flush=True)
        server.serve_forever()
