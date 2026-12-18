import {useEffect,useRef,useState} from 'react'
import {Mic,MicOff,Play,Volume2,Square} from 'lucide-react'
import {matchGate} from './speech'
import type {Run,Quiz} from './run'

declare global{
 const qjAudio:{
  speak:(text:string,slow?:boolean)=>Promise<'done'|'cancel'|'error'>
  stop:()=>void
  enabled:boolean
  speaking:boolean
  setEnabled:(enabled:boolean)=>void
 }
}

declare function raceProfile():{
 size:number,controlCount:number,moves:string[],controls:string[],
 clear():void,resetControls():void,remember(c:string,s:number[]):boolean,learnControl(c:string,s:number[]):boolean
}
type State='on'|'off'|'connecting'
type Port={
 status:(s:string)=>void,level:(x:number)=>void,state:(s:State)=>void,
 execute:(c:string,ms:number)=>void,atGate:()=>boolean,gate:()=>Quiz,calibrating:()=>boolean,
 answer:(q:Quiz,text:string)=>boolean,
  suggest:(q:Quiz,text:string)=>boolean,
 training:(command:string|null,commands:string[],heard:string,shape:number[])=>boolean
}
declare function raceMicrophone(signal:AbortSignal,ui:Port,profile:ReturnType<typeof raceProfile>):{
 start():Promise<void>,stop(message?:string):void,reset(active:boolean):void,enabled:boolean
}
const actions:Record<string,string>={солға:'Левая полоса',ортаға:'Центр',оңға:'Правая полоса',секір:'Прыжок',еңкей:'Пригнуться',алға:'Ответить или продолжить',тоқта:'Пауза'}

export function useControls(run:Run,view:string,pause:()=>void,resume:()=>void){
 const [profile]=useState(raceProfile)
 const [state,setState]=useState<State>('off')
 const [message,status]=useState('Проверь команды перед стартом')
 const [tip,hint]=useState('Попробуй «оңға» или «секір»')
 const [step,train]=useState<'moves'|'controls'|null>(null)
 const meter=useRef<HTMLElement>(null)
 const port=useRef<ReturnType<typeof raceMicrophone>|null>(null)
 const exampleId=useRef(0)
 const [listeningTo,showWord]=useState('')
 async function hear(word:string){
  const id=++exampleId.current
  const mic=port.current
  if(mic?.enabled)mic.reset(false)
  const cancel=listeningTo===word
  qjAudio.stop()
  showWord(cancel?'':word)
  if(mic?.enabled)status(cancel?'Пауза…':'Слушай · '+word)
  const result=cancel?'cancel':await qjAudio.speak(word)
  if(id!==exampleId.current)return
  showWord('')
  // Keep the loudspeaker tail out of the next command.
  if(mic?.enabled){
   await new Promise(done=>setTimeout(done,240))
   if(id===exampleId.current&&mic.enabled)mic.reset(true)
  }
  if(id===exampleId.current&&result==='error')status('Не удалось включить озвучку')
 }
 function speaker(word:string,label?:string){
  const active=listeningTo===word
  return <button type="button" className="hear" lang="kk" aria-pressed={active}
   aria-label={(active?'Остановить':'Послушать')+' · '+word} onClick={()=>hear(word)}>
   {active?<Square size={14} fill="currentColor"/>:<Volume2 size={17}/>}{label}
  </button>
 }
 const current=useRef<Port>(null!)
 const testing=['voice','enable'].includes(view)
 const live=state==='on'
 function instruct(mode:'moves'|'controls'){
  const i=mode==='moves'?profile.size:profile.controlCount
  hint((i+1)+' / 4 · '+(mode==='controls'&&i%2?'Повтори':'Скажи')+' «'+profile[mode][i]+'»')
 }
 function calibrate(mode:'moves'|'controls'){
  qjAudio.stop()
  port.current?.reset(true)
  if(mode==='moves')profile.clear()
  else profile.resetControls()
  train(mode);instruct(mode)
 }
 current.current={
  status,level(value){if(meter.current)meter.current.style.transform='scaleX('+value+')'},
  state(s){
   setState(s)
   if(s==='off'){
    train(null)
    if(run.voice){run.setVoice(false);if(view==='play'&&run.hearts)pause()}
   }
  },
  atGate:()=>view==='play'&&run.waiting,
  calibrating:()=>!!step,
  gate:()=>run.quiz,
  suggest(q,text){
   if(view!=='play'||!run.waiting||run.quiz!==q)return false
   const index=q.spoken.indexOf(text)
   if(index<0)return false
   run.lane=index-1
   return true
  },
  answer(q,text){
   if(view!=='play'||!run.waiting||run.quiz!==q)return false
   const i=matchGate(q.spoken,text)
   if(i<0)return false
   run.select(i,true);return true
  },
  training(command,commands,heard,shape){
   if(!testing||!step)return false
   const moves=step==='moves'
   const word=profile[step][moves?profile.size:profile.controlCount]
   if(!heard||commands?.length>1||(command&&command!==word)||
      !(moves?profile.remember(word,shape):profile.learnControl(word,shape))){
    hint('Повтори «'+word+'» отдельно')
   }else if((moves?profile.size:profile.controlCount)===4){
    train(null);hint('Готово! Проверь команду или начни забег.')
   }else instruct(step)
   return true
  },
  execute(c){
   if(testing){hint(actions[c]||'Повтори команду');return}
   if(view==='pause'){if(c==='алға')resume();return}
   if(view!=='play'||!run.hearts||!run.voice)return
   if(c==='тоқта'){pause();return}
   run.command(c)
  }
 }
 useEffect(()=>{
  const controller=new AbortController()
  // Keep the same worklet and stream across the countdown, gates and pause.
  const ui=new Proxy({} as Port,{get:(_,key:keyof Port)=>current.current[key]})
  port.current=raceMicrophone(controller.signal,ui,profile)
  const hide=()=>{if(document.hidden)port.current?.stop()}
  document.addEventListener('visibilitychange',hide,{signal:controller.signal})
  return ()=>{exampleId.current++;qjAudio.stop();controller.abort()}
 },[])
 useEffect(()=>{
  exampleId.current++;qjAudio.stop();showWord('')
  if(!testing&&view!=='play'&&view!=='pause'){
   port.current?.stop('Проверь команды перед стартом')
   if(view==='result')profile.clear()
  }else if(view==='play'||view==='pause'){
   train(null)
   port.current?.reset(true)
  }
 },[view])
 const meterBar=<div className="mic-level"><i ref={meter} style={{transform:'scaleX(0)'}}/></div>
 const end=()=>{run.setVoice(false);port.current?.stop()}
 function setup(start:(voice:boolean)=>void){
  async function begin(){
   qjAudio.stop()
   const mic=port.current!
   if(!mic.enabled)await mic.start()
   if(mic.enabled){train(null);start(true)}
  }
  return <>
   <h2>Голосовой забег</h2>
   <div className="directions" lang="kk">
    {speaker('солға','← Солға')}{speaker('ортаға','Ортаға')}{speaker('оңға','Оңға →')}
    {speaker('секір','↑ Секір')}{speaker('еңкей','↓ Еңкей')}{speaker('тоқта','Ⅱ Тоқта')}
   </div>
   <p className="guide-text">Нажми на команду, чтобы послушать. «Секір» — прыжок, «еңкей» — пригнуться, «тоқта» — пауза. У ворот скажи перевод. {speaker('алға','Алға')} — продолжить или подтвердить полосу.</p>
   <div id="gVoice" className={live?'on':''}>
    <button id="gMic" className="plain" onClick={()=>{qjAudio.stop();if(state==='off')port.current?.start();else end()}}>
     {state==='off'?<><Mic/> Проверить голос</>:state==='connecting'?'Отмена':<><MicOff/> Выключить микрофон</>}
    </button>
    {meterBar}
    <small id="gVoiceState" role="status">{message}</small>
    {live&&<><p id="gTryResult">{tip}</p>
     <button id="gTrain" className="plain" onClick={()=>{if(step){train(null);hint('Настройка остановлена')}else calibrate('moves')}}>{step?'Отменить настройку':'Настроить под мой голос'}</button>
     {profile.size===4&&!step&&profile.controlCount<4&&<button className="plain" id="gMoreVoice" onClick={()=>calibrate('controls')}>Настроить «алға» и «тоқта»</button>}
    </>}
   </div>
   <button id="gGo" className="gold" disabled={state==='connecting'} onClick={begin}><Mic/> Играть голосом</button>
   <button className="plain" onClick={()=>{end();start(false)}}><Play/> Без микрофона</button>
   <small>Звук обрабатывается на этом компьютере. Образцы команд хранятся в памяти до конца забега.</small>
  </>
 }
 const hud=<div className="voice-status"><button aria-label="Выключить голосовое управление" onClick={end}><Mic/></button>
  <span><span role="status" id="gVoiceState">{message}</span>{meterBar}
   <small>{run.waiting?'Назови слово или выбери полосу':'← Солға · Ортаға · Оңға → · ↑ Секір · ↓ Еңкей'}</small>
  </span></div>
 return {setup,hud,end,live,speaker}
}
