import {readFileSync} from 'node:fs'

export function audioSource(runner=false){
 const manifest=JSON.parse(readFileSync('voice/manifest.json','utf8'))
 const dictionary=readFileSync('atlas/words.txt','utf8').split(/\r?\n/)
  .filter(line=>line.trim()&&!line.startsWith('#')).map(line=>[line.split(' ')[0],line.slice(line.indexOf(' ')+1)])
 const track=readFileSync('runner/words.ts','utf8').split('`')[1].trim().split(/\r?\n/).map(line=>line.trim().split(' '))
 const commands=Object.entries({солға:'налево',оңға:'направо',ортаға:'в центр',еңкей:'пригнись',секір:'прыгни',тоқта:'остановись',алға:'вперёд'})
 const namesInBook=new Set(dictionary.map(([w])=>w))
 for(const entry of [...track,...commands,['кітапхана','библиотека'],['сәлем','привет'],['рақмет','спасибо'],['жолдас','товарищ']]){
  if(!namesInBook.has(entry[0]))dictionary.push(entry)
  namesInBook.add(entry[0])
 }
 const available=(runner?[...track,...commands]:dictionary).map(([word])=>word)
 for(const word of available)if(!manifest[word])throw Error('Missing pronunciation for '+word)
 const names={tap:'pluck_001',select:'select_002',open:'open_001',back:'back_001',success:'confirmation_001',
  win:'confirmation_004',map:'drop_002',hint:'question_002',switch:'toggle_002',again:'bong_001',pop:'pluck_002'}
 const clips=Object.fromEntries(Object.entries(names).map(([k,v])=>[k,
  'data:audio/wav;base64,'+readFileSync('assets/sounds/'+v+'.wav').toString('base64')]))
 const pack={clips,words:runner?[]:dictionary,voice:runner?Object.fromEntries(available.map(w=>[w,manifest[w]])):manifest}
 return readFileSync('atlas/sounds.js','utf8').replace('/*SOUND_PACK*/',()=>JSON.stringify(pack).replaceAll('<','\\u003c'))
}
