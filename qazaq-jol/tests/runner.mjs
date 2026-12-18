import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {Run} from '../runner/run.ts'
import {matchGate} from '../runner/speech.ts'

const speech=readFileSync(new URL('../atlas/voice-commands.js',import.meta.url),'utf8')
function detector(){
 const messages=[]
 let Worklet
 const ctx={
  sampleRate:16000,currentTime:0,
  registerProcessor:(_,ctor)=>Worklet=ctor,
  AudioWorkletProcessor:class {port={postMessage:m=>messages.push(m)}}
 }
 runInNewContext(speech+'\nraceDetector()',ctx)
 const node=new Worklet()
 node.port.onmessage({data:1})
 return {messages,send(n,volume){
  for(let i=0;i<n;i++){
   node.process([[new Float32Array(128).fill(volume)]])
   ctx.currentTime+=.008
  }
 }}
}

test('Предварительное распознавание сохраняет исходную границу команды',()=>{
 const {send,messages}=detector()
 send(20,0);send(32,.2);send(5,0)
 const early=messages.find(m=>m.preview)
 assert.ok(early)
 send(9,0)
 assert.equal(messages.filter(m=>m.samples).length,1)
 send(1,0)
 const last=messages.at(-1)
 assert.ok(last.identical)
 assert.deepEqual(last.samples,early.samples)
})

test('Пауза внутри слова отменяет предварительный ответ, обе части сохраняются',()=>{
 const {send,messages}=detector()
 send(20,0);send(30,.1);send(10,0);send(25,.2);send(15,0)
 const finals=messages.filter(m=>m.samples&&!m.preview)
 assert.equal(messages.filter(m=>m.cancel).length,1)
 assert.equal(finals.length,1)
 assert.ok(finals[0].samples.includes(3277)&&finals[0].samples.includes(6553))
})

test('Смена полосы по голосу остаётся плавной и занимает до 190 мс',()=>{
 const r=new Run()
 r.setVoice(true)
 r.command('солға');r.tick(.06);assert.ok(r.x<0&&r.x>-1)
 r.tick(.06);assert.equal(r.x,-1)
 r.command('оңға');r.tick(.09);assert.ok(Math.abs(r.x)<.1)
 r.tick(.10);assert.equal(r.x,1)
})

test('Отменённая или запоздалая команда не меняет полосу',async()=>{
 let port
 const emitted=[],requests=[]
 const context={
  AbortController,URL,Blob,performance,setTimeout,clearTimeout,window:new EventTarget(),
  navigator:{mediaDevices:{getUserMedia:async()=>({getAudioTracks:()=>[{}],getTracks:()=>[]})}},
  AudioContext:class {
   currentTime=0; sampleRate=16000; audioWorklet={addModule:async()=>{}}
   async resume(){} async close(){}
   createMediaStreamSource(){return {connect:n=>n}}
  },
  AudioWorkletNode:class {
   constructor(){port=this.port={postMessage:turn=>{port.turn=turn}}}
   connect(){} disconnect(){}
  },
  fetch:async(_,opts)=>{
   if(!opts.body.length)return {ok:true}
   return new Promise(resolve=>requests.push(cmd=>resolve({ok:true,json:async()=>({
    command:cmd,commands:[cmd],heard:cmd,verifiedCommand:true
   })})))
  }
 }
 const create=runInNewContext(speech+'\nraceMicrophone',context)
 const controller=new AbortController()
 const mic=create(controller.signal,{
  status(){},state(){},level(){},atGate:()=>false,calibrating:()=>false,
  training:()=>false,execute:cmd=>emitted.push(cmd)
 })
 await mic.start()
 const send=data=>port.onmessage({data:{turn:port.turn,...data}})
 const samples=new Int16Array(6400)
 const flush=()=>new Promise(resolve=>setImmediate(resolve))
 send({preview:true,samples});send({cancel:true})
 requests.shift()('солға')
 await flush()
 assert.deepEqual(emitted,[])
 send({preview:true,samples})
 requests.shift()('оңға')
 await flush()
 assert.deepEqual(emitted,[])
 send({samples,end:0});await flush()
 assert.deepEqual(emitted,['оңға'])
 send({samples,end:0});mic.reset(true)
 requests.shift()('алға')
 await flush()
 assert.deepEqual(emitted,['оңға'])
 controller.abort()
})

test('Управление голосом всегда указывает полосу, прыжок и приземление',()=>{
 const r=new Run()
 r.setVoice(true)
 for(const [word,lane] of [['солға',-1],['оңға',1],['ортаға',0]]){
  r.command(word);r.tick(.4);assert.equal(r.x,lane)
 }
 r.command('секір');r.tick(.2);assert.ok(r.y>1)
 r.command('еңкей');r.tick(.2);assert.equal(r.y,0)
})

test('Ворота ждут ответа, движение само по себе не подтверждает перевод',()=>{
 const r=new Run()
 r.setVoice(true)
 r.distance=r.quiz.at-9
 r.command('оңға');r.tick(12)
 assert.ok(r.waiting)
 r.command('солға');r.command('алға')
 assert.ok(!r.waiting)
 r.tick(2)
 assert.equal(r.correct+r.mistakes.length,1)
})

test('Один неоднозначный ответ не выбирает за ученика',()=>{
 const labels=['мектеп','қол','көл']
 assert.equal(matchGate(labels,'мектеп'),0)
 assert.equal(matchGate(labels,'мектеп қол'),-1)
 assert.equal(matchGate(labels,'кол'),-1)
 assert.equal(matchGate(labels,'қол'),1)
 assert.equal(matchGate(labels,'кітап'),-1)
})
