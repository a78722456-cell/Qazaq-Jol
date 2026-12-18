import {existsSync} from 'node:fs'

export async function prepareMic(s){
 await s.evaluate(()=>{
  const audio=new AudioContext({sampleRate:16000})
  navigator.mediaDevices.getUserMedia=async()=>{
   await audio.resume()
   window.micTest=audio.createMediaStreamDestination()
   return micTest.stream
  }
  window.sayCommand=async (base64,gain=1)=>{
   const input=audio.createBufferSource()
   const decode=b=>audio.decodeAudioData(Uint8Array.from(atob(b),c=>c.charCodeAt(0)).buffer)
   if(Array.isArray(base64)){
    const chunks=await Promise.all(base64.map(async b=>{
     const x=(await decode(b)).getChannelData(0)
     let start=0,end=x.length
     while(start<end&&Math.abs(x[start])<.012)start++
     while(end>start&&Math.abs(x[end-1])<.012)end--
     return x.slice(Math.max(0,start-400),end+400)
    }))
    input.buffer=audio.createBuffer(1,chunks[0].length+chunks[1].length,16000)
    input.buffer.copyToChannel(chunks[0],0)
    input.buffer.copyToChannel(chunks[1],0,chunks[0].length)
   }
   else if(base64)input.buffer=await decode(base64)
   else{
    input.buffer=audio.createBuffer(1,6500,16000)
    const a=input.buffer.getChannelData(0)
    for(let i=0;i<a.length;i++)a[i]=.12*Math.sin(i*.1)
   }
   const volume=audio.createGain()
   volume.gain.value=gain
   input.connect(volume).connect(micTest)
   input.start()
  }
 })
 if(!existsSync('../tmp/cmdAigul1.mp3')){
  await s.page().route('**/api/game/command',route=>route.fulfill({json:{command:route.request().postDataBuffer()?.length?'оңға':null}}))
 }
}
