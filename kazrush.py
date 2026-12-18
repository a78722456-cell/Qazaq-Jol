"""Offline Russian to Kazakh suggestions. Run python kazrush.py once to install."""
import hashlib
from pathlib import Path
import threading

ROOT = Path(__file__).resolve().parent / ".models" / "kazrush"
ONNX = "kozhikov/deepvk_ru_kk_onnx/resolve/bccb3dac29324ebf8d618c0ece232d247a6f3bd5/"
FILES = {
    "tokenizer.json": ("deepvk/kazRush-ru-kk/resolve/74990263b0113cd18243a4fd322db719f876b875/",
                       "d9555d6734c281e9aa959727e641e32a6c5f4a0088ec4d246fbc965a2dc6144d"),
    "encoder_model.onnx": (ONNX, "3729492e2a7c529d3da6c92c69f227eb0900a43cca017bc974d6f034b8dc4d64"),
    "decoder_model.onnx": (ONNX, "72cca2994bd746879700ac65d76b8a40966ab4825b5dfebcf055bec11f936337"),
}


def verify(path, expected):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest() == expected


def install():
    from urllib.request import urlretrieve
    ROOT.mkdir(exist_ok=True, parents=True)
    for name, (prefix, digest) in FILES.items():
        path = ROOT / name
        if path.is_file() and verify(path, digest):
            continue
        print("Installing", name, flush=True)
        temp = path.with_suffix(".part")
        urlretrieve("https://huggingface.co/" + prefix + name, temp)
        if not verify(temp, digest):
            raise OSError("Checksum mismatch for " + name)
        temp.replace(path)


_lock = threading.Lock()
_translator = None


class Translator:
    def __init__(self):
        import onnxruntime as ort
        from tokenizers import Tokenizer
        for name, (_, digest) in FILES.items():
            if not verify(ROOT / name, digest):
                raise OSError("KazRush checksum mismatch")
        self.tokenizer = Tokenizer.from_file(str(ROOT / "tokenizer.json"))
        options = ort.SessionOptions()
        options.intra_op_num_threads = 4
        options.add_session_config_entry("session.intra_op.allow_spinning", "0")
        self.encoder, self.decoder = (
            ort.InferenceSession(str(ROOT / name), options, providers=["CPUExecutionProvider"])
            for name in ("encoder_model.onnx", "decoder_model.onnx"))

    def run(self, text):
        import numpy as np
        ids = np.array([self.tokenizer.encode(text).ids], dtype=np.int64)
        if ids.size > 100:
            return ""
        mask = np.ones_like(ids)
        hidden, = self.encoder.run(None, {"input_ids": ids, "attention_mask": mask})
        inputs = {"encoder_attention_mask": mask, "encoder_hidden_states": hidden}
        output = [0]
        for _ in range(min(64, ids.size * 2 + 8)):
            inputs["input_ids"] = np.array([output], dtype=np.int64)
            logits, = self.decoder.run(["logits"], inputs)
            token = int(logits[0, -1].argmax())
            if token == 1:
                return self.tokenizer.decode(output[1:]).strip()
            if not token or token == 2 or output[-3:] == [token] * 3:
                break
            output.append(token)
        return ""


def translate(text):
    global _translator
    if len(text) > 180 or not all((ROOT / name).is_file() for name in FILES):
        return ""
    with _lock:
        try:
            if _translator is None:
                _translator = Translator()
            return _translator.run(text)
        except Exception:
            # Optional model. Keep the rubric and the local phrasebook available.
            return ""


if __name__ == "__main__":
    install()
