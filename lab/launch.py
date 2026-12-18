"""Interactive Windows launcher. Keep the Gemini API key out of command-line arguments."""
from getpass import getpass
import os
import subprocess

if __name__ == "__main__":
    try:
        key = os.getenv("GEMINI_API_KEY") or getpass("Gemini API key (hidden, Enter to test offline): ")
        env = dict(os.environ, GEMINI_API_KEY=key.strip())
        if not key.strip():
            print("No Gemini key. The bench can open, but inference requires a key.")
        binary = os.path.join(env.get("CARGO_TARGET_DIR") or "target", "release", "lab.exe")
        raise SystemExit(subprocess.call([binary], env=env))
    except KeyboardInterrupt:
        pass
