import '../../src/integration/app'
import {examples} from './examples.js'
const bar=document.querySelector('section')!,slot=document.querySelector('#audio')!,kindEl=document.querySelector('#kind')!
let player:HTMLAudioElement|null=null
function reset(){
 if(player){player.pause();player.removeAttribute('src');player.load();player=null}
 slot.replaceChildren()
 bar.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed','false'))
}
function live(){
 reset();kindEl.textContent='Самостоятельная проба · без оценки'
 lesson.resume()
}
const lesson=(window as any).QazaqTasks.mount(document.querySelector('#show'),{
 initialTaskId:'route-library',demoMode:true,hideNavigation:true,onLive:live
})
for(const [id,label,taskId,sample,defaults,kind,excerpt,advice,highlightIds] of examples as any[]){
 const local=(window as any).localReviews?.[id]
 const transcript=local?.transcript??sample, quote=local?.quote??excerpt
 const scores=local?.scores??defaults, tip=local?.tip??advice
 const [completion,coherence,vocabulary]=scores
 const b=document.createElement('button')
 b.textContent=label
 b.onclick=()=>{
  if(!lesson.showExample({taskId,attemptId:'demo',transcript,scores:{completion,coherence,vocabulary},feedback:{kind,quote,tip,highlightIds}}))return
  reset();kindEl.textContent='Текстовый пример · без микрофона'
  b.setAttribute('aria-pressed','true')
  const file=(window as any).juryRecordings?.[id]
  if(!file||!/^[-\w.]+\.(ogg|webm|wav|mp4|m4a|mp3)$/i.test(file))return
  const audio=player=new Audio()
  audio.onloadedmetadata=()=>{if(audio===player){slot.append(audio);kindEl.textContent=local?.note||'Запись · подготовленный разбор'}}
  audio.onerror=()=>audio.remove()
  audio.controls=true;audio.src='./audio/'+file
 }
 bar.append(b)
}
const back=document.createElement('button')
back.textContent='Вернуться к живой записи';back.onclick=live;bar.append(back)
bar.querySelector('button')!.click()
