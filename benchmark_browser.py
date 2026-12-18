"""Local-only browser WER benchmark using the same public FLEURS samples as benchmark_kk."""
import json
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from benchmark_kk import ROOT, COUNT

SITE = Path("sites/soyle-host/dist")
PAGE = """<!doctype html><html lang="ru"><meta charset="utf-8">
<title>Söyle · FLEURS</title><body><h1>Казахская речь · Vosk</h1>
<p>Загрузка модели…</p><pre></pre>
<script type="module">
import {recognize} from './speech.js'
import {decode} from './audio.js'
const info=document.querySelector('p')
const words=s=>s.toLowerCase().match(/[\\p{Letter}\\p{Number}_]+/gu)||[]
function distance(a,b){
  let row=Array.from({length:b.length+1},(_,j)=>j)
  a.forEach((x,i)=>{
    const next=[i+1]
    b.forEach((y,j)=>next.push(Math.min(row[j+1]+1,next[j]+1,row[j]+Number(x!==y))))
    row=next
  })
  return row[b.length]
}
try{
  const files=await(await fetch('/references')).json(),times=[]
  let n=0,edits=0,exact=0
  for(const [name,ref] of files){
    const pcm=await decode(await(await fetch('/'+name)).blob())
    const start=performance.now()
    const hyp=await recognize(pcm)
    const sec=(performance.now()-start)/1000
    const a=words(ref),err=distance(a,words(hyp))
    n+=a.length
    edits+=err
    exact+=Number(err===0)
    times.push(sec)
    info.textContent=times.length+'/'+files.length+' · WER '+edits+'/'+n+' ('+(100*edits/n).toFixed(2)+'%) · Точно '+exact
    document.querySelector('pre').textContent+=name+' '+err+'/'+a.length+' '+sec.toFixed(3)+' s\\n'
  }
  const first=times.shift()
  times.sort((a,b)=>a-b)
  info.textContent+=' · Первая '+first.toFixed(3)+' с · Медиана остальных '+times[Math.floor(times.length/2)].toFixed(3)+' с'
}catch(e){info.textContent=String(e)}
</script></body></html>"""


def serve():
    names = sorted((ROOT / "manifest.txt").read_text(encoding="utf8").splitlines())[:COUNT]
    assert len(names) == COUNT and all(n.removesuffix(".wav").isdigit() and n.endswith(".wav") for n in names)
    labels = {r[1]: r[3] for s in (ROOT / "test.tsv").read_text(encoding="utf8").splitlines()
              if len(r := s.split("\t")) >= 4}
    reference = json.dumps([(name, labels[name]) for name in names]).encode()
    assets = {"/" + p.relative_to(SITE).as_posix(): p for p in SITE.rglob("*") if p.is_file()}
    assets.update({"/" + name: ROOT / name for name in names})

    class Handler(SimpleHTTPRequestHandler):
        def do_HEAD(self):
            self.send_error(405)

        def do_GET(self):
            if self.path == "/":
                data, mime = PAGE.encode(), "text/html; charset=utf-8"
            elif self.path == "/references":
                data, mime = reference, "application/json"
            elif self.path in assets:
                data, mime = assets[self.path].read_bytes(), self.guess_type(self.path)
            else:
                return self.send_error(404)
            self.send_response(200)
            self.send_header("Content-Type", mime)
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

    with ThreadingHTTPServer(("127.0.0.1", 8792), Handler) as server:
        print("http://127.0.0.1:8792/", flush=True)
        server.serve_forever()


if __name__ == "__main__":
    serve()
