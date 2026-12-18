"""Exercise the real Rust worker pipes with a tiny deterministic ASR stand-in."""
from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager
import os
from pathlib import Path
import shutil
import subprocess
import time
import venv

import httpx
import pytest


# This module is copied into a disposable working directory. Neither real
# speech.py nor the inference libraries are present in its isolated venv.
STUB = """
from pathlib import Path
import os
import time

warmed = False

def warmup():
    global warmed
    Path('starting').write_text(str(os.getpid()))
    if os.getenv('PRELOAD_TEST') == 'fail':
        raise RuntimeError('fake initialization failure')
    deadline = time.monotonic() + 10
    while not Path('continue').exists():
        if time.monotonic() > deadline:
            raise TimeoutError()
        time.sleep(.01)
    warmed = True
    return {'model': 'stub', 'device': 'cpu'}

def recognize(pcm):
    if os.getenv("PRELOAD_TEST") == "crash" and warmed:
        os._exit(9)
    return {'text': str(os.getpid()), 'note':'', 'words':[], 'warmed':warmed, 'size':len(pcm)}
"""


@contextmanager
def isolated_server(folder, mode):
    venv.EnvBuilder(with_pip=False).create(folder / ".venv")
    for filename in ("worker.py", "rubric.py", "journey.py", "short_answers.py"):
        shutil.copyfile(filename, folder / filename)
    (folder / "speech.py").write_text(STUB, encoding="utf8")
    target = Path(os.getenv("CARGO_TARGET_DIR", "target")).resolve()
    binary = target / "release" / ("soyle.exe" if os.name == "nt" else "soyle")
    env = dict(os.environ, SOYLE_PORT="0", SOYLE_COURSE="standard", TEACHER_KEY="test-only",
               PRELOAD_TEST=mode, ASR_PRELOAD_TIMEOUT_MS="2000" if mode == "timeout" else "15000")
    env.pop("ASR_PRELOAD", None)
    if mode == "disabled":
        env["ASR_PRELOAD"] = "0"
    proc = subprocess.Popen([binary], cwd=folder, env=env, text=True, stdout=subprocess.PIPE)
    try:
        url = proc.stdout.readline().strip()
        assert url.startswith("http://127.0.0.1:")
        with httpx.Client(base_url=url, headers={"X-Soyle": "1"}, trust_env=False, timeout=8) as c:
            yield c
    finally:
        (folder / "continue").touch()
        proc.terminate()
        proc.wait(timeout=5)
        proc.stdout.close()


def until(predicate):
    deadline = time.monotonic() + 5
    while not predicate():
        if time.monotonic() > deadline:
            pytest.fail("worker did not reach expected state")
        time.sleep(.02)


def post_audio(c):
    return c.post("/api/audio", content=bytes(16_000),
                  headers={"Content-Type": "application/octet-stream"})


def test_first_recording_waits_while_scoring_is_available(tmp_path):
    with isolated_server(tmp_path, "normal") as c:
        starting = tmp_path / "starting"
        until(starting.exists)
        with ThreadPoolExecutor(1) as pool:
            first = pool.submit(post_audio, c)
            try:
                auth = {"Authorization": "Bearer test-only"}
                # The read lock held by audio makes DELETE return 409.
                until(lambda: c.delete("/api/class", headers=auth).status_code == 409)
                assert not first.done()
                assert post_audio(c).status_code == 429
                assert c.get("/api/tasks").is_success
                row = c.post("/api/answers", json={"task":"route","text":"Мектептен шық."})
                assert row.is_success
            finally:
                (tmp_path / "continue").touch()
            for response in (first.result(), post_audio(c)):
                assert response.is_success
                data = response.json()
                assert data["text"] == starting.read_text()
                assert data["warmed"] and data["size"] == 16_000 and data["draft"]


@pytest.mark.parametrize("mode", ["fail", "timeout", "disabled"])
def test_cold_recording_survives_skipped_or_broken_preload(tmp_path, mode):
    with isolated_server(tmp_path, mode) as c:
        starting = tmp_path / "starting"
        if mode != "disabled":
            until(starting.exists)
        response = post_audio(c)
        assert response.is_success
        data = response.json()
        assert not data["warmed"] and data["draft"]
        if mode == "disabled":
            assert not starting.exists()
        else:
            assert data["text"] != starting.read_text()

def test_crashed_preloaded_worker_replays_clip_once(tmp_path):
    with isolated_server(tmp_path, "crash") as c:
        until((tmp_path / "starting").exists)
        old_pid = (tmp_path / "starting").read_text()
        (tmp_path / "continue").touch()
        response = post_audio(c)
        assert response.is_success
        data = response.json()
        assert data["size"] == 16_000 and data["text"] != old_pid
        assert data["draft"] and not data["warmed"]
        assert post_audio(c).json()["text"] == data["text"]
