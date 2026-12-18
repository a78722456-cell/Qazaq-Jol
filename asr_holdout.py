"""Prepare a disjoint local FLEURS kk_kz sample without loading an ASR model.

Run python asr_holdout.py to fetch and verify, or pass --check for offline use.
Source: https://huggingface.co/datasets/google/fleurs (Google, CC BY 4.0).
We select dev clips and store their original TSV lines as test.tsv for the
existing benchmark reader. This is a development sample, not a speaker split.
"""
import argparse
from collections import Counter
from contextlib import closing
from hashlib import sha256
from itertools import islice
from pathlib import Path
import re
import struct
import tarfile
import unicodedata

import httpx


SOURCE = ("https://huggingface.co/datasets/google/fleurs/resolve/"
          "70bb2e84b976b7e960aa89f1c648e09c59f894dd/data/kk_kz/")
ROOT = Path("tmp/holdout")
ORIGINAL = Path("tmp/fleurs")
QUOTAS = {"FEMALE": 25, "MALE": 25}
COUNT = sum(QUOTAS.values())
ORIGINAL_SHA = "9532a506c9b33a864fe3aaa9d7b2a9cad51c10ed60c74326b083bb2890ba9854"
HOLDOUT_SHA = "7ba2d1ba87c49c89b64dbdeb52accda818cb5b70692ae37259008ebc985d07c8"
AUDIT_SHA = "87add8eb3ec3ffef48d8529d7e6463adfb539e56fb89094a8d6187ca71b2d832"


def fingerprint(rows):
    digest = sha256()
    for row, wav in sorted(rows, key=lambda pair: pair[0][1]):
        digest.update("\t".join(row).encode("utf8"))
        digest.update(sha256(wav).digest())
    return digest.hexdigest()


def normalized(text):
    return " ".join(re.findall(r"\w+", unicodedata.normalize("NFKC", text).casefold()))


def labels(lines):
    result = {}
    for line in lines.splitlines():
        row = line.split("\t")
        if (len(row) != 7 or not re.fullmatch(r"[0-9]+\.wav", row[1])
                or not normalized(row[3]) or row[1] in result):
            raise ValueError("Malformed or repeated FLEURS entry")
        result[row[1]] = row
    return result


def audio_digest(wav, n):
    # This pinned FLEURS release contains mono 16 kHz float32 WAVs.
    if (len(wav) < 58 or wav[:4] != b"RIFF" or wav[8:16] != b"WAVEfmt "
            or struct.unpack_from("<HHI", wav, 20) != (3, 1, 16000)
            or wav[50:54] != b"data" or len(wav) != 58 + 4 * n
            or struct.unpack_from("<I", wav, 54)[0] != 4 * n or not 8000 <= n <= 960000):
        raise ValueError("Unexpected audio format or duration")
    return sha256(wav[58:]).hexdigest()


def local_rows(root):
    table = labels((root / "test.tsv").read_text(encoding="utf-8-sig"))
    for name in (root / "manifest.txt").read_text(encoding="utf-8-sig").splitlines():
        row = table[name]
        yield row, (root / name).read_bytes()


def remote_rows(split):
    with httpx.Client(follow_redirects=True, timeout=60) as client:
        r = client.get(SOURCE + split + ".tsv")
        r.raise_for_status()
        table = labels(r.content.decode("utf-8-sig"))
        with client.stream("GET", SOURCE + f"audio/{split}.tar.gz") as response:
            response.raise_for_status()
            chunks = response.iter_bytes(chunk_size=65536)

            class Reader:
                def read(self, size):
                    return next(chunks, b"")

            with tarfile.open(fileobj=Reader(), mode="r|gz", bufsize=65536) as archive:
                for item in archive:
                    if item.isfile() and item.name.endswith(".wav"):
                        if item.size > 4_000_000:
                            raise ValueError("Oversized clip")
                        row = table[Path(item.name).name]
                        yield row, archive.extractfile(item).read()


def reference(check):
    if check or (ORIGINAL / "manifest.txt").exists():
        rows = list(local_rows(ORIGINAL))
    else:
        with closing(remote_rows("test")) as stream:
            rows = list(islice(stream, 20))
    if len(rows) != 20 or fingerprint(rows) != ORIGINAL_SHA:
        raise ValueError("Expected the original 20 unmodified FLEURS test recordings")
    return rows


def choose(previous, candidates, check=False, quotas=QUOTAS):
    names, texts, audio, ids = set(), set(), set(), set()
    counts = Counter()
    result = []
    for row, wav in previous:
        names.add(row[1])
        texts.update(normalized(t) for t in row[2:4])
        audio.add(audio_digest(wav, int(row[5])))
        ids.add(row[0])
    for row, wav in candidates:
        digest = audio_digest(wav, int(row[5]))
        phrases = {normalized(t) for t in row[2:4]}
        if (row[1] in names or row[0] in ids or phrases & texts or digest in audio
                or counts[row[6]] >= quotas[row[6]]):
            if check:
                raise ValueError(f"Overlap or quota error: {row[1]}")
            continue
        names.add(row[1])
        texts.update(phrases)
        audio.add(digest)
        ids.add(row[0])
        counts[row[6]] += 1
        result.append((row, wav))
        if not check and len(result) == sum(quotas.values()):
            break
    if counts != quotas:
        raise ValueError(f"Incomplete sample: {counts}")
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Verify both local sets only")
    parser.add_argument("--audit", action="store_true", help="Additional 100 disjoint test clips")
    args = parser.parse_args()
    previous = reference(args.check)
    root, split, expected, quotas = ROOT, "dev", HOLDOUT_SHA, QUOTAS
    if args.audit:
        dev = choose(previous, local_rows(ROOT), check=True)
        if fingerprint(dev) != HOLDOUT_SHA:
            raise ValueError("Run asr_holdout.py to prepare the original 50 clips")
        previous += dev
        root, split, expected = ROOT.parent / "audit", "test", AUDIT_SHA
        quotas = {"FEMALE": 50, "MALE": 50}
    if not args.check:
        with closing(remote_rows(split)) as stream:
            selected = choose(previous, stream, quotas=quotas)
        if fingerprint(selected) != expected:
            raise ValueError("Downloaded sample differs from the pinned holdout")
        root.mkdir(parents=True, exist_ok=True)
        for row, wav in selected:
            (root / row[1]).write_bytes(wav)
        (root / "test.tsv").write_text("".join("\t".join(r) + "\n" for r, _ in selected),
                                       encoding="utf8", newline="\n")
        (root / "manifest.txt").write_text("".join(r[1] + "\n" for r, _ in selected),
                                           encoding="utf8", newline="\n")
    rows = choose(previous, local_rows(root), check=True, quotas=quotas)
    if fingerprint(rows) != expected:
        raise ValueError("Cached sample differs from the pinned holdout")
    duration = sum(int(r[5]) for r, _ in rows) / 16000
    words = sum(len(normalized(r[3]).split()) for r, _ in rows)
    print(f"FLEURS kk_kz/{split}: {len(rows)} clips, {duration:.2f}s, {words} words")
    print("No repeated file name, normalized text, sentence ID or audio payload.")
    print("SHA256:", expected)


if __name__ == "__main__":
    main()
