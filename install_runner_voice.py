"""Install the offline Kazakh Vosk model embedded in QazaqRunner-Mic.zip."""
import base64
import io
from pathlib import Path
import sys
import tarfile
import zipfile

DEST = Path(__file__).parent / ".models" / "vosk-kz"


def install(archive):
    with zipfile.ZipFile(archive) as z:
        page = z.read("QazaqRunner.html")
        start = page.index(b'>', page.index(b'id="qr-model"')) + 1
        data = base64.b64decode(page[start:page.index(b'</script>',start)], validate=True)
        DEST.mkdir(exist_ok=True, parents=True)
        (DEST / 'LICENSE').write_bytes(z.read('licenses/vosk-model-small-kz-0.42/LICENSE'))
    with tarfile.open(fileobj=io.BytesIO(data),mode='r:gz') as model:
        for member in model:
            if not member.isfile() or not member.name.startswith('model/'):
                continue
            path = (DEST / member.name[6:]).resolve()
            if not path.is_relative_to(DEST.resolve()) or member.size > 64 * 1024**2:
                raise ValueError('Unexpected model entry')
            path.parent.mkdir(exist_ok=True,parents=True)
            path.write_bytes(model.extractfile(member).read())


if __name__ == '__main__':
    install(sys.argv[1] if len(sys.argv)>1 else Path.home()/'Downloads/Telegram Desktop/QazaqRunner-Mic.zip')
