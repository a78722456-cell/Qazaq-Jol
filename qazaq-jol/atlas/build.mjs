import {readFileSync,writeFileSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
import {mkdirSync,readdirSync,unlinkSync} from 'node:fs'
import {audioSource} from './sounds.mjs'
const read=p=>readFileSync(p,'utf8').replace(/^\uFEFF/,'')
const mapFiles=['src/data/routes.ts','src/scenes/art.ts','src/geo/terrain.ts','src/scenes/walk.ts','src/geo/engine.ts']
const map=mapFiles.map(file=>stripTypeScriptTypes(read(file),{mode:'transform'})
 .replace(/^import .*$/gm,'').replace(/^export /gm,'')).join('\n')
const assets=['balkhash','earth'].map(name=>'const '+name+'='+read('assets/'+name+'.json')+';').join('\n')
const journalExamples=read('src/demo/examples.js').replace('export const examples','const examples');
const app=read('atlas/app.js').replace('/*JOURNEY*/',()=>[
 journalExamples,audioSource(),...['answers','map-app','pronunciation','speech-client','tabs','learning','teacher','account','diary','classroom','games','runner'].map(name=>read('atlas/'+name+'.js'))
].join('\n'));
const html=read('atlas/template.html').replace(/\/\*(STYLE|DATA|MAP|RECORD|APP)\*\//g,(_,tag)=>({
 STYLE:read('src/integration/app.css')+'\n'+read('atlas/style.css')+'\n'+read('atlas/teacher.css')+'\n'+read('atlas/school.css')+'\n'+read('atlas/games.css')+'\n'+read('atlas/pronunciation.css'),
 DATA:read('atlas/routes.json').replace(/</g,'\\u003c'),
 MAP:assets+'\n'+map,RECORD:read('src/speech/recording.js'),APP:app
})[tag])
writeFileSync('dist/index.html',html)
writeFileSync('index.html',html)
mkdirSync('dist/voice',{recursive:true})
const files=new Set(Object.values(JSON.parse(read('voice/manifest.json'))))
for(const file of files){
 if(!/^[a-f0-9]{16}\.mp3$/.test(file))throw Error('Invalid voice asset name')
 writeFileSync('dist/voice/'+file,readFileSync('voice/'+file))
}
writeFileSync('dist/voice/manifest.json',read('voice/manifest.json'))
for(const file of readdirSync('dist/voice')){
 if(/^[a-f0-9]{16}\.mp3$/.test(file)&&!files.has(file))unlinkSync('dist/voice/'+file)
}
