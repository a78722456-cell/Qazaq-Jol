"""Check the desktop launcher without opening a real browser or loading ASR."""
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler
from pathlib import Path
from threading import Thread
from unittest.mock import MagicMock
import webbrowser

import pytest

import local_atlas as app


@contextmanager
def running(handler):
    with app.AtlasServer(("127.0.0.1", 0), handler) as server:
        thread = Thread(target=server.serve_forever, kwargs={"poll_interval": .02})
        thread.start()
        try:
            yield server.server_port
        finally:
            server.shutdown()
            thread.join()


@pytest.fixture
def launches(monkeypatch, tmp_path):
    monkeypatch.setattr(app, "BUILD", tmp_path)
    (tmp_path / "index.html").write_bytes(b'<html lang="ru"><title>Qazaq Jol</title>')
    monkeypatch.delenv("QAZAQ_JOL_NO_BROWSER", raising=False)
    opened = []
    monkeypatch.setattr(webbrowser, "open", lambda url: opened.append(url) or True)
    return opened


def test_default_and_classic_launchers():
    root = Path(__file__).parent
    assert "call start-qazaq-jol.cmd" in (root / "start.cmd").read_text()
    assert "local_atlas.py --open" in (root / "start-qazaq-jol.cmd").read_text()
    for mode in ("demo", "quality", "fast"):
        assert "call start-classic.cmd" in (root / f"start-{mode}.cmd").read_text()


def test_start_opens_map_after_speech_startup(monkeypatch, launches):
    @contextmanager
    def speech():
        assert not launches
        yield
        assert launches == ["http://127.0.0.1:8771/"]

    server = MagicMock()
    monkeypatch.setattr(app, "local_speech", speech)
    monkeypatch.setattr(app, "AtlasServer", server)
    app.main(open_browser=True)
    server.assert_called_once_with(("127.0.0.1", 8771), app.Atlas)
    server.return_value.serve_forever.assert_called_once()


class Site(BaseHTTPRequestHandler):
    title = b"Qazaq Jol"

    def do_GET(self):
        self.send_response(200)
        self.end_headers()
        self.wfile.write(b'<html data-local-asr data-school><title>' + self.title + b'</title>')


def test_repeat_launch_reuses_server(monkeypatch, launches):
    with running(Site) as port:
        monkeypatch.setattr(app, "PORT", port)
        app.main(open_browser=True)
        assert launches == [f"http://127.0.0.1:{port}/"]


def test_other_site_is_not_opened(monkeypatch, launches):
    class Other(Site):
        title = b"Other"

    with running(Other) as port:
        monkeypatch.setattr(app, "PORT", port)
        with pytest.raises(SystemExit, match="Cannot start Qazaq Jol"):
            app.main(open_browser=True)
        assert not launches
