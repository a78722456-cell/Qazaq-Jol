// Run beside the local server with the existing Aigul / Daulet MP3 fixtures.
// Playback goes through the real detector, loopback server and command handler.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {chromium} from 'playwright'
import {prepareMic} from './runner-mic.mjs'

const words=['солға','оңға','ортаға','секір','алға','тоқта','еңкей']
const samples=['Aigul','Daulet'].flatMap(voice=>words.map((word,i)=>{
 const file=i<6?'cmd'+voice+i:'runner-'+voice+'-еңкей'
 return {voice,word,data:readFileSync('../tmp/'+file+'.mp3').toString('base64')}
}))
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--mute-audio']})
try{
 const p=await browser.newPage({viewport:{width:400,height:700}})
 await p.goto('http://127.0.0.1:8771/runner.html')
 await prepareMic(p)
 await p.click('.qr .play')
 await p.evaluate(()=>{
  window.results=[]
  const status=document.querySelector('#gVoiceState')
  new MutationObserver(()=>{
   const m=status.textContent.match(/^(.*) · (\d+) мс$/u)
   if(m)window.results.push([m[1],Number(m[2])])
  }).observe(status,{childList:true,characterData:true,subtree:true})
 })
 await p.click('#gMic')
 await p.waitForSelector('#gVoice.on')
 const times=[]
 for(const {voice,word,data} of samples){
  await p.evaluate(async data=>{window.results.length=0;await window.sayCommand(data)},data)
  await p.waitForFunction(()=>window.results.length>0,null,{timeout:3200})
  const rows=await p.evaluate(()=>window.results)
  assert.deepEqual(rows.map(r=>r[0]),[word],voice+' '+word)
  times.push(rows[0][1])
  console.log(voice,word,rows[0][1])
 }
 times.sort((a,b)=>a-b)
 const mid=times.length/2
 console.log('Median ms',(times[mid-1]+times[mid])/2,'max',times.at(-1))
}finally{
 await browser.close()
}
