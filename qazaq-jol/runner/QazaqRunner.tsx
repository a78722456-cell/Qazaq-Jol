import {useState,useRef,useEffect,useReducer,type PointerEvent} from 'react'
import {Volume2,VolumeX,Maximize,Minimize,Heart,Play,Pause,Trophy,Mic,Shirt,X,House,RotateCcw,Flame,Check,Map,ChevronDown} from 'lucide-react'
import {Run,swipe,type Action} from './run'
import Scene from './Scene'
import {useControls} from './controls'
import {Logo,Coin} from './Logo'
import {CityMap} from './Map'
import {places} from './places'
import {Sky} from './Sky'
import {Sound} from './sound'
import {skins} from './hero'
import {gateColors} from './city'
import '@fontsource-variable/nunito'
import '@fontsource/russo-one/cyrillic.css'
import '@fontsource/russo-one/latin.css'
import './style.css'
type View='enable'|'map'|'home'|'play'|'pause'|'result'|'shop'|'voice'|'help'
const empty={route:2,mascot:0,coins:0,best:0,meters:0,combo:0,owned:[0],skin:0,mute:false}
const key='qazaq-runner-v1:'+((window.frameElement as HTMLElement)?.dataset.player||'guest')
function load(){
 try{return {...empty,...JSON.parse(localStorage.getItem(key)||'{}')} as typeof empty}catch{return empty}
}
const keys:Record<string,Action>={KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',Space:'jump',KeyW:'jump',ArrowUp:'jump',KeyS:'down',ArrowDown:'down'}
export default function QazaqRunner({onFinish}:{onFinish?:(stats:{score:number,meters:number,correct:number,errors:number})=>void}={}){
 const [view,show]=useState<View>('home'),[data,update]=useState(load)
 const [r,replace]=useState(()=>new Run()),[sound]=useState(()=>new Sound())
 const [big,expand]=useState(false),[record,setRecord]=useState(false)
 const [,refresh]=useReducer(n=>n+1,0)
 const previous=useRef(-1),ended=useRef(false)
 const root=useRef<HTMLDivElement>(null),labels=useRef<HTMLDivElement>(null)
 const start=useRef<number[]>([])
 const controls=useControls(r,view,()=>show('pause'),()=>show('play'))
 const playing=view==='play',active=playing||view==='pause'||view==='result'||view==='enable'
 sound.enabled=qjAudio.enabled&&!data.mute&&!controls.live&&!qjAudio.speaking
 useEffect(()=>{
  const sync=()=>refresh()
  window.addEventListener('qj-effects',sync)
  return ()=>window.removeEventListener('qj-effects',sync)
 },[])
 useEffect(()=>{try{localStorage.setItem(key,JSON.stringify(data))}catch{}},[data])
 function go(v:View){
  if(view==='enable'&&v==='play'&&!r.voice)controls.end()
  sound.play('tap');show(v)
  root.current?.focus({preventScroll:true})
 }
 function play(){go('voice')}
 function startRun(voice:boolean){
  const round=new Run()
  round.setVoice(voice)
  round.sound=sound.play
  previous.current=-1;ended.current=false
  replace(round);go('play');sound.play('start')
 }
 function finish(){
  if(ended.current)return
  ended.current=true
  setRecord(r.score>data.best)
  update({...data,coins:data.coins+r.coins,best:Math.max(data.best,r.score),meters:Math.max(data.meters,Math.floor(r.distance)),combo:Math.max(data.combo,r.maxCombo)})
  show('result');sound.play('end')
  window.frameElement?.dispatchEvent(new CustomEvent('run-finished',{detail:{city:places[data.route].name,correct:r.correct,score:r.score}}))
  onFinish?.({score:r.score,meters:Math.floor(r.distance),correct:r.correct,errors:r.mistakes.length})
 }
 function frame(){
  if(!r.hearts&&!r.ending)return finish()
  if(Math.floor(r.time*20)!==previous.current){previous.current=Math.floor(r.time*20);refresh()}
 }
 function buy(i:number){
  const cost=data.owned.includes(i)?0:skins[i].cost
  if(cost>data.coins)return
  update({...data,skin:i,coins:data.coins-cost,owned:cost?[...data.owned,i]:data.owned})
  sound.play('good')
 }
 function mute(){
  const enable=!qjAudio.enabled||data.mute
  qjAudio.setEnabled(enable)
  sound.enabled=enable&&!controls.live&&!qjAudio.speaking
  sound.play('tap');update({...data,mute:false})
 }
 useEffect(()=>{
  const sync=()=>expand(document.fullscreenElement===root.current)
  const hide=()=>{if(document.hidden&&playing){if(r.hearts)show('pause');else finish()}}
  function keydown(e:KeyboardEvent){
   if(!root.current?.contains(e.target as Node)&&e.target!==document.body)return
   if(e.metaKey||e.ctrlKey||e.altKey||e.target instanceof HTMLInputElement)return
   if(playing&&r.waiting&&e.code==='Enter'&&!(e.target instanceof HTMLButtonElement)){e.preventDefault();r.select(r.lane+1);return}
   if(playing&&keys[e.code]){e.preventDefault();if(!e.repeat)r.move(keys[e.code]);return}
   if(e.repeat)return
   if(e.code==='Escape'||e.code==='KeyP'){
    if(playing&&r.ending)return
    if(playing)go('pause')
    else if(view==='pause'||view==='enable')go('play')
    else if(e.code==='Escape')go('home')
   }
   if((e.code==='Space'||e.code==='Enter')&&view==='home'&&!(e.target instanceof HTMLButtonElement)){e.preventDefault();play()}
  }
  document.addEventListener('keydown',keydown)
  document.addEventListener('visibilitychange',hide)
  document.addEventListener('fullscreenchange',sync)
  return ()=>{
   document.removeEventListener('keydown',keydown)
   document.removeEventListener('visibilitychange',hide)
   document.removeEventListener('fullscreenchange',sync)
  }
 },[view,r])
 function down(e:PointerEvent){
  if(!playing||!e.isPrimary||(e.target as HTMLElement).closest('button,input'))return
  start.current=[e.clientX,e.clientY];root.current?.setPointerCapture(e.pointerId)
 }
 function up(e:PointerEvent){
  if(!playing||!e.isPrimary||!start.current.length)return
  const a=swipe(e.clientX-start.current[0],e.clientY-start.current[1])
  start.current=[]
  if(a)r.move(a)
 }
 const changeCity=<button className="citypick" onClick={()=>go('map')} aria-label={'Выбрать город, сейчас '+places[data.route].name}><Map/>{places[data.route].name}<ChevronDown/></button>
 const muted=data.mute||!qjAudio.enabled
 const audio=<button className="circle" onClick={mute} aria-label={muted?'Включить звук':'Выключить звук'}>{muted?<VolumeX/>:<Volume2/>}</button>
 const home=<button className="blue" onClick={()=>go('home')}><House/> Меню</button>
 return <div data-down={r.crouch>0} data-lane={r.lane} data-jumping={r.y>0} data-view={view} className={'qr '+(playing?'playing':'')} ref={root} tabIndex={-1} onPointerDown={down} onPointerUp={up} onPointerCancel={()=>start.current=[]}>
  <Sky active={active} route={data.route}/>
  <div className="world"><Scene suspended={view==='voice'} route={data.route} mascot={data.mascot} run={r} active={active} playing={playing} onFrame={frame} skin={data.skin} labels={labels}/></div>
  {view==='home'?<>
   <div className="top">
    <div className="stats"><div className="pill" title="Личный рекорд"><Trophy className="cup" fill="#f8b44e"/>{data.best}</div><div className="pill"><Coin/>{data.coins}</div></div>
    <div className="tools">{audio}<button className="circle" aria-label="Как играть" onClick={()=>go('help')}>?</button>
    {document.fullscreenEnabled&&<button className="circle fs" aria-label="Полный экран" onClick={()=>{void (big?document.exitFullscreen():root.current?.requestFullscreen())?.catch(()=>{})}}>{big?<Minimize/>:<Maximize/>}</button>}</div>
   </div>
   <Logo/>
   <div className="pick-wrap">{changeCity}</div>
   <div className="menu">
    <button className="tile" onClick={()=>go('shop')}><Shirt fill="#bdebd1"/><span>Магазин</span></button>
    <button className="gold play" onClick={play}><Mic/>Играть</button>
    <button className="tile purple" aria-label="Играть без микрофона" onClick={()=>startRun(false)}><Play/><span>Вручную</span></button>
   </div>
  </>:view==='map'?<CityMap route={data.route} select={i=>{update({...data,route:i});sound.play('tap')}} close={()=>go('home')} play={play}/>:playing?<>
   <div className="top">
    <div className="stack">
     <div className="hearts">{[1,2,3].map(i=><Heart key={i} fill={i<=r.hearts?'#d96551':'#a8baaf'}/>)}</div>
     <div className="pill"><Coin/>{r.coins}</div>
    </div>
    <div className="score">{r.score}<small>{Math.floor(r.distance)} м · Ур. {r.level}</small></div>
    <div className="stack"><button className="circle" aria-label="Пауза" disabled={r.ending} onClick={()=>go('pause')}><Pause fill="#194e46"/></button>
     {r.combo>0&&<div className="pill"><Flame fill="#f4a44c"/>×{r.combo}</div>}</div>
   </div>
   {r.asking&&<div className="question">{r.voice?'Скажи по-казахски':'Выбери перевод'}<strong lang={r.voice?'ru':'kk'}>{r.prompt} {!r.voice&&controls.speaker(r.prompt)}</strong><div className="bar" style={{width:((r.quiz.at-r.distance)/33*100)+'%'}}/></div>}
   <div ref={labels} className="labels" hidden={!r.asking}>{r.options.map((c,i)=><button key={c} className={r.lane+1===i?'target':''} style={{backgroundColor:gateColors[i]}} lang={r.voice?'kk':'ru'} onClick={()=>r.select(i)}>{c}</button>)}
    {r.waiting&&<div className="gateEars">{r.options.map(word=><div key={word}>{controls.speaker(word)}</div>)}</div>}
   </div>
   {r.voice&&!r.ending&&controls.hud}
   {!r.voice&&!r.ending&&<button className="circle race-mic" aria-label="Включить голосовое управление" onClick={()=>go('enable')}><Mic/></button>}
   {r.remaining>0&&<div key={r.reactionAt} role="status" className={'toast '+(r.positive?'':'bad')}>{r.positive?<Check/>:<X/>}<span>{r.toast}{r.reaction==='oops'&&<small>Верный перевод · −1 ♥</small>}</span></div>}
   {!r.voice&&r.time<3&&<div className="hint">Свайпы · WASD · Стрелки</div>}
  </>:<div className="shade"><section className="panel" role="dialog" aria-modal="true">
   <button className="circle close" onClick={()=>go(view==='pause'||view==='enable'?'play':'home')} aria-label="Закрыть"><X/></button>
   {view==='shop'&&<>
    <h2>Магазин</h2><div className="pill"><Coin/>{data.coins}</div>
    <div className="characters">{['Сайгачонок','Барс'].map((name,i)=><button key={name} aria-pressed={data.mascot===i} onClick={()=>{sound.play('tap');update({...data,mascot:i})}}>{data.mascot===i&&<Check size={17}/>}{name}</button>)}</div>
    <div className="skins">{skins.map((s,i)=>{
     const own=data.owned.includes(i),current=i===data.skin
     return <button key={i} disabled={current||(!own&&s.cost>data.coins)} onClick={()=>buy(i)} className={current?'worn':''}><Shirt size={59} stroke={s.dark} fill={s.coat}/><b>{s.name}</b>
     <span>{current?<><Check/> Надето</>:own?'Надеть':<><Coin/> {s.cost}</>}</span></button>
    })}</div>
    <small>Собирай монеты на трассе. Верный перевод даёт очки.</small>
   </>}
   {view==='voice'&&controls.setup(voice=>startRun(voice))}
   {view==='enable'&&controls.setup(voice=>{r.setVoice(voice);go('play')})}
   {view==='help'&&<>
    <h2>Как играть</h2>
    <div className="guide">
     <p><b>A / D или ← →</b> — смени дорожку.</p>
     <p><b>W, ↑ или пробел</b> — прыгни через низкий барьер. Высокий обеги сбоку.</p>
     <p><b>S или ↓</b> — пригнись или быстро приземлись. На телефоне делай свайпы в тех же направлениях.</p>
     <p>Беги в ворота с переводом казахского слова. Можно нажать на вариант. Каждый верный ответ подряд увеличивает награду до 500 очков.</p>
     <p><b>Голос</b> — «солға», «ортаға», «оңға» выбирают полосу. «Секір» — прыжок, «еңкей» — пригнуться. У ворот скажи казахский перевод русского слова. Можно выбрать и вручную. Enter подтверждает текущую дорожку. Монеты начисляются только при касании.</p>
     <p>За ошибку или столкновение теряешь одно из трёх сердец. <b>P</b> — пауза.</p>
    </div><button className="gold" onClick={play}><Play fill="white"/> Играть</button>
   </>}
   {view==='pause'&&<>
    <h2>Пауза</h2>{r.voice&&controls.live&&<small>Микрофон включён · Скажи «алға» для продолжения</small>}<b>{places[data.route].name}</b><p>{Math.floor(r.distance)} м · {r.score} очк.</p>
    <button className="gold" onClick={()=>go('play')}><Play fill="white"/> Продолжить</button>
    <button className="plain" onClick={()=>{if(r.voice){controls.end();refresh()}else go('enable')}}><Mic/>{r.voice?'Выключить голос':'Управлять голосом'}</button>
    <div className="row">{audio}<button className="plain" onClick={finish}>Завершить забег</button></div>
   </>}
   {view==='result'&&<>
    <h2>{record?'Новый рекорд!':'Итоги забега'}</h2>
    <strong className="prompt">{r.score} очк.</strong>
    <div className="row"><b>{Math.floor(r.distance)} м</b><b className="pill"><Coin/>+{r.coins}</b><b>Комбо ×{r.maxCombo}</b></div>
    <p>Верно {r.correct} из {r.correct+r.mistakes.length} · Столкновений {r.hits}</p>
    <small>Рекорды за всё время · {data.best} очк. · {data.meters} м · ×{data.combo}</small>
    <h3>Разбор ошибок</h3>
    {r.mistakes.length?r.mistakes.map((w,i)=><div className="mistake" key={i}>{controls.speaker(w.kk)}<b>{w.kk} — {w.ru}</b> <s>{w.given}</s></div>):<p>{r.correct?'Все переводы верны!':'Ты ещё не прошёл ворота.'}</p>}
    {changeCity}<div className="row">{home}<button className="gold" onClick={play}><RotateCcw/> Ещё раз</button></div>
   </>}
  </section></div>}
 </div>
}
