import {readFileSync as read,writeFileSync as write,copyFileSync} from 'node:fs'
const page=(file,script)=>write('dist/'+file,read(file,'utf8').replace(/<script type="module"[^>]+><\/script>/,
'<script src="./embed/qazaq-jol.js"></script>'+script))
page('classic.html',`<script>QazaqJol.mount(document.getElementById('journey'),{demoUrl:'./jury.html'})</script>`)
const data=read('src/demo/examples.js','utf8').replace('export const examples','const examples')
const jury=read('src/demo/jury.ts','utf8').replace(/^import .*$/gm,'').replaceAll('(window as any)','window')
const {transform}=await import('esbuild')
write('dist/jury.js',(await transform(data+'\n'+jury,{loader:'ts',format:'iife',target:'es2022'})).code)
write('dist/recordings.js','window.juryRecordings = {}\n')
page('jury.html','<script src="./recordings.js"></script><script src="./jury.js"></script>')
copyFileSync('src/integration/types.ts','dist/embed/index.d.ts')
copyFileSync('assets/balkhash.json','dist/embed/balkhash.json')
write('dist/embed/NOTICE.txt',`Qazaq Jol
Natural Earth, public domain. https://www.naturalearthdata.com/about/terms-of-use/
Lake Balkhash (balkhash.json) via geo-maps and Atyrau square location via Mapcarta:
© OpenStreetMap contributors https://www.openstreetmap.org/copyright
ODbL 1.0 https://opendatacommons.org/licenses/odbl/1-0/
The separate database excerpt balkhash.json is available under the same licence.
See SOURCES.md in the source distribution for the point catalogue and provenance.

sane-topojson
`+read('assets/NaturalEarth-MIT.txt','utf8')+'\ngeo-maps\n'+read('assets/geo-maps-MIT.txt','utf8'))

await import('./atlas/build.mjs')
await import('./runner/build.mjs')
