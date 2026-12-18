import type {Cue} from './run'
export class Sound {
 ctx?:AudioContext
 enabled=true
 play=(cue:Cue)=>{
  if(!this.enabled||!window.AudioContext)return
  try{
   const ac=this.ctx??=new AudioContext()
   if(ac.state==='suspended')void ac.resume()
   const tones={coin:[988,1480],jump:[355],hit:[190,135],wrong:[494,392,294],start:[440,659,880],end:[554,494,330],tap:[640],good:[659,830,988,1319]}[cue]
   tones.forEach((freq,i)=>{
    const o=ac.createOscillator(),v=ac.createGain(),t=ac.currentTime+i*(cue==='coin'?.045:cue==='wrong'?.125:.084)
    o.frequency.setValueAtTime(freq,t)
    o.frequency.exponentialRampToValueAtTime(freq*(cue==='jump'?2.8:cue==='hit'?.51:1),t+.135)
    o.type=cue==='hit'?'triangle':'sine'
    v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(.064,t+.009);v.gain.exponentialRampToValueAtTime(.0001,t+.25)
    o.connect(v);v.connect(ac.destination);o.start(t);o.stop(t+.26)
   })
  }catch{}
 }
}
