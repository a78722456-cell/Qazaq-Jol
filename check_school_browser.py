"""Run from the project root after npm run build. Use a throwaway database."""
import os
from pathlib import Path
import subprocess
import tempfile
import threading
import local_atlas
import school

if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as tmp, local_atlas.local_speech(), local_atlas.ThreadingHTTPServer(
        ("127.0.0.1", 0), local_atlas.Atlas
    ) as server:
        school.DB = Path(tmp) / "test.db"
        threading.Thread(target=server.serve_forever, daemon=True).start()
        env = dict(os.environ, TEST_ATLAS=f"http://127.0.0.1:{server.server_port}/",
                   TEST_BROWSER_PROFILE=str(Path(tmp) / "profile"))
        chrome = Path("C:/Program Files/Google/Chrome/Application/chrome.exe")
        if chrome.exists():
            env.setdefault("CHROMIUM_PATH", str(chrome))
        try:
            for suite in ["session", "local-atlas", "games"]:
                subprocess.run(["node", f"tests/{suite}.mjs"], cwd="qazaq-jol", env=env, check=True)
        finally:
            server.shutdown()
