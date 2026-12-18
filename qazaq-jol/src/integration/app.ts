import {mountSpeech,tasks,covers,escapeText as esc,criteria} from 'virtual:speech'
import type {Options,Context,Trip,Result} from './types'
import {cities,owner,place,norm,validate} from '../data/routes'
import type {City,Stop} from '../data/routes'
import {Journey,restore,day} from '../journey/model'
import {CameraMap} from '../geo/engine'
import {art,ico,saiga,logo} from '../scenes/art'
import {prepare,prepTitles} from '../scenes/prep'
import styles from './app.css?inline'
import speechStyles from '../speech/style.css?inline'

validate(cities,tasks.map(t=>t.taskId))
const button=(a:string,text:string,cls='',icon='')=>`<button class="${cls}" data-a="${a}">${icon?ico(icon):''}${text}</button>`
const tool=(a:string,title:string,key:string)=>`<button data-a="${a}" title="${title}" aria-label="${title}">${ico(key)}</button>`
const count=p=>p.steps.filter(Boolean).length
const titles=['Карта','Разговор','Практика','Мой путь']
const cityArt=(c:City)=>`<span class="thumb">${art(c.illustration)}</span>`
const goal=(s:Stop)=>`<small class="eyebrow">Точка ${s.stopId.slice(-1)} из 3</small><h2>${s.names[0]}</h2><span class="kk" lang="kk">${s.names[1]}</span><p>${s.goal}</p>`
function monthView(days:string[],month:number){
 const current=day(),a=current.split('-').map(Number)
 const first=new Date(a[0],a[1]-1+month,1),y=first.getFullYear(),m=first.getMonth()
 const grid=Array.from({length:new Date(y,m+1,0).getDate()},(_,i)=>{
    const id=[y,String(m+1).padStart(2,'0'),String(i+1).padStart(2,'0')].join('-')
    return `<span class="${days.includes(id)?'trained':''}" title="${days.includes(id)?'Практика':'Без занятия'}">${i+1}</span>`
 }).join('')
 let streak=0
 for(let i=0;i<=days.length;i++){
  const date=new Date(Date.UTC(a[0],a[1]-1,a[2]-i)).toISOString().slice(0,10)
  if(days.includes(date))streak++
  else if(i>0)break
 }
 return `<div class="calendar"><h3>Серия занятий · ${streak} дн.</h3><div class="row">${tool('prevMonth','Прошлый месяц','left')}<b>${first.toLocaleString('ru',{month:'long',year:'numeric'})}</b>${tool('nextMonth','Следующий месяц','right')}</div><div class="dates">${'Пн Вт Ср Чт Пт Сб Вс'.split(' ').map(d=>'<b>'+d+'</b>').join('')}${'<i></i>'.repeat((first.getDay()+6)%7)}${grid}</div></div>`
}

export function mount(element:HTMLElement,o:Options & {demoUrl?:string}={}):Trip{
 if(!(element instanceof HTMLElement))throw Error('Нужен контейнер')
 if(o.initialCityId&&!owner(o.initialCityId))throw Error('UNKNOWN_CITY')
 if(!['internal','external'].includes(o.recordingMode??'internal')||!Number.isSafeInteger(o.maxScore??2)||(o.maxScore??2)<1)throw Error('INVALID_OPTIONS')
 const host=document.createElement('div')
 host.style.cssText='display:block;width:100%;height:100%;min-height:300px;container-type:size'
 element.append(host)
 const root=host.attachShadow({mode:'open'})
 const $=<T extends HTMLElement=HTMLElement>(s:string)=>root.querySelector<T>(s)!
 const nav=o.showAppNavigation!==false
 const storageKey='qazaq-jol:v1:'+encodeURIComponent(o.profileKey||'local')
 let temporary=false,raw:string|null=null
 try{raw=localStorage.getItem(storageKey)}catch{temporary=true}
 const j=new Journey(restore(raw))
 const reduced=()=>j.data.settings.reduce||matchMedia('(prefers-reduced-motion: reduce)').matches
 let dead=false,transition=0,expanded=false,collapsed=false,small=false,query='',listOpen=true
 let toastTimer:number|undefined,lesson:any=null,lessonStop:Stop|null=null,practice=false,phase='',attempt:string|null=null
 let screen=0,month=0,cleanupPrep:(()=>void)|undefined,cleanupOther:(()=>void)|undefined
 let savedFocus:HTMLElement|null=null,pendingAction:(()=>void)|null=null
 let audioCtx:AudioContext|undefined
 const history=new Map(),counts=new Map(),heard=new Set<string>()
 const events=new AbortController(),signal=events.signal
 root.innerHTML=`<style>${speechStyles}\n${styles}</style>
  <div class="jol ${o.panelSide==='left'?'left':''} ${nav?'':'bare'}" lang="ru">
    <section class="field">
      <div class="terrain" role="region" aria-label="Карта. Стрелки для перемещения, плюс и минус для масштаба" tabindex="0"></div>
      <div class="top">${nav?`<div class="brand">${logo}<span>${esc(o.brandName||'Qazaq Jol')}</span></div>`:''}
        <div class="overall"></div>
        <div class="modes" hidden>${button('geo','Карта','','map')}${button('path','Путь','','route')}</div>
      </div>
      <div class="floating">
        <div class="rose" title="Север сверху" aria-label="Север сверху">С<svg viewBox="0 0 34 39"><path d="M17 1L30 36 17 29 4 36Z" fill="#25694f"/><path d="M17 1v28l13 7Z" fill="#80ad7d"/></svg></div>
        <div class="scale">${tool('plus','Приблизить','plus')}${tool('minus','Отдалить','minus')}</div>
        <div class="return" hidden>${tool('center','К текущей точке','focus')}</div>
      </div>
      <div class="tools-map">${button('country','<span>Весь Казахстан</span>','','fit')}${button('all','Весь путь','','route')}</div>
      <span class="mapnote"></span>
      <div class="credit">Natural Earth · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a></div>
      <div class="toast" role="status" aria-live="polite" hidden></div>
    </section>
    <aside><div class="mobile-handle"></div><div class="side-content"></div></aside>
    <div class="fold"></div>
    <div class="extra-screen" hidden></div>
    ${nav?`<nav>${titles.map((t,i)=>button('nav'+i,t,'',['map','mic','cards','user'][i])).join('')}</nav>`:''}
    <section class="lesson" hidden><div class="lesson-bar">${button('closeLesson','К прогулке','','left')}<b></b></div><div class="lesson-info"></div><div class="speech"></div><div class="finish"></div></section>
    <dialog><p></p><div></div></dialog>
  </div>`
 const app=$('.jol'),side=$('.side-content'),toast=$('.toast'),dialog=$<HTMLDialogElement>('dialog')
 function say(text:string){
   clearTimeout(toastTimer);toast.hidden=!text;toast.textContent=text
   if(text)toastTimer=window.setTimeout(()=>{toast.hidden=true},4300)
 }
 function save(emit=true){
   if(!temporary){
    try{localStorage.setItem(storageKey,JSON.stringify(j.data))}catch{temporary=true;say('Прогресс сохранится только до закрытия страницы.')}
   }
   if(emit)o.onProgressChange?.(structuredClone(j.data.routes))
 }
 function chime(){
   if(!j.data.settings.sound||lesson||!window.AudioContext)return
   try{
     const ctx=audioCtx??=new AudioContext(),osc=ctx.createOscillator(),gain=ctx.createGain()
     osc.frequency.value=630;gain.gain.setValueAtTime(.045,ctx.currentTime);gain.gain.exponentialRampToValueAtTime(.0001,ctx.currentTime+.15)
     osc.connect(gain);gain.connect(ctx.destination);osc.start();osc.stop(ctx.currentTime+.16)
   }catch{}
 }
 function confirm(text:string,yes:string,fn:()=>void){
   pendingAction=fn
   dialog.querySelector('p')!.textContent=text
   dialog.querySelector('div')!.innerHTML=button('stay','Остаться','primary')+button('discard',yes)
   if(!dialog.open)dialog.showModal()
 }
 function guard(fn:()=>void){
   if(dead)return false
   if(lesson?.unsafe()){
     confirm('При переходе текущая запись будет удалена.','Удалить запись и перейти',fn)
     return false
   }
   fn();return true
 }
 function status(c:City){
   return count(j.data.routes[c.routeId])
 }
 function updateTop(){
   $('.overall').innerHTML=ico('flag')+'<span>Остановки</span><b>'+j.total+'/'+cities.length*3+'</b>'
   $('.modes').hidden=!j.city
   for(const btn of root.querySelectorAll<HTMLButtonElement>('.modes button'))btn.setAttribute('aria-pressed',String(btn.dataset.a===map.view))
   $('.return').hidden=!j.city
   const target=j.mode==='entry'?'К старту':'К текущей точке'
   const center=$('[data-a=center]');center.title=target;center.setAttribute('aria-label',target)
   $('[data-a=all]').hidden=map.view!=='path'
   $('.mapnote').textContent=map.view==='path'?'Схема прогулки':'Порядок заданий · Улицы временно недоступны'
   $('.tools-map').classList.toggle('hasCity',!!j.city)
   app.classList.toggle('withCity',!!j.city)
   app.classList.toggle('walking',map.moving)
   app.classList.toggle('muted',reduced())
 }
 const map=new CameraMap($('.terrain'),j,id=>select(id,'map'),updateTop,reduced)
 $('[data-a=country]').title='Весь Казахстан';$('[data-a=country]').setAttribute('aria-label','Весь Казахстан')
 function row(c:City){
   const selected=j.city===c
   const n=status(c)
   return `<div class="city-row ${selected?'chosen':''}"><button data-a="pick:${c.cityId}" aria-pressed="${selected}">
    ${cityArt(c)}<span><strong>${c.names[0]}</strong><small>${c.theme}</small><span class="progress"><i style="--pct:${n/3*100}%"></i>${n}/3</span></span>${ico('right')}</button>
    <button data-a="expand:${c.cityId}" aria-expanded="false">Места${ico('down')}</button><div hidden>${places(c)}</div></div>`
 }
 function places(c:City){
  const p=j.data.routes[c.routeId]
  return c.stops.map((s,i)=>`<button class="subplace" data-a="pick:${s.stopId}"><b>${i+1}</b><span>${s.names[0]}<small>${p.steps[i]==='done'?'Выполнено':p.steps[i]==='skipped'?'Пропущено':i===0?'Старт':p.visited.includes(i)?'Посещено':'Впереди'}</small></span></button>`).join('')
 }
 function list(){
   const q=norm(query)
   const found=cities.filter(c=>[...c.names,...c.aliases,c.theme].some(t=>norm(t).includes(q)))
   const stops=q?cities.flatMap(c=>c.stops.filter(s=>s.names.some(n=>norm(n).includes(q))).map(s=>`<button class="subplace" data-a="pick:${s.stopId}"><span class="thumb">${art(s.art)}</span><span>${s.names[0]}<small>${c.names[0]} · Точка ${s.stopId.slice(-1)}</small></span></button>`)):[]
   $('.results').innerHTML=found.map(row).join('')+stops.join('')||'<p>Ничего не найдено. Попробуй другое название.</p>'
 }
 function arrows(){
   return `<div class="row switch-city">${tool('prev','Предыдущий город','left')}${button('list',j.city?.names[0]||'Куда отправимся?','city-title','down')}${tool('next','Следующий город','right')}</div>`
 }
 function help(){
   return `<div class="bubble">${saiga()}<div><b>Сәлем!</b><p>Выбери город и тренируй казахский в пути.</p></div></div>`
 }
 const jury=o.demoUrl?'<a class="jury" href="'+esc(o.demoUrl)+'">'+ico('demo')+'Примеры для защиты</a>':''
 function panel(){
   cleanupPrep?.();cleanupPrep=undefined
   updateTop()
   app.classList.toggle('collapsed',collapsed)
   app.classList.toggle('expanded',expanded)
   app.classList.toggle('small',small)
   $('.fold').innerHTML=collapsed?tool('fold','Открыть города','menu'):tool('fold','Свернуть панель',o.panelSide==='left'?'left':'right')
   $('.mobile-handle').innerHTML=tool('sheet',small?'Развернуть':'Свернуть',small?'up':'down')+arrows()
   if(listOpen||!j.city){
    side.innerHTML=`<div class="heading"><h1>Куда отправимся?</h1>${j.city?tool('closeList','К остановке','cross'):''}</div>
     <label class="search">${ico('find')}<input type="search" aria-label="Найти город или место" placeholder="Найти город или место" value="${esc(query)}"></label>
     <div class="results"></div><div class="desk-arrows">${tool('prev','Предыдущий город','left')}<small>Выбор города</small>${tool('next','Следующий город','right')}</div>
     ${help()}${jury}${temporary?'<small>Прогресс хранится до закрытия.</small>':''}`
    list()
    if(j.city)side.querySelector('.chosen')?.scrollIntoView({block:'nearest'})
    return
   }
   const c=j.city,s=j.stop,p=j.progress
   const detail=`<details class="itinerary"><summary>Остановки · ${status(c)}/3</summary>${places(c)}</details>`
   const head=`<div class="desktop-only">${arrows()}</div><div class="route-row">${cityArt(c)}<div><b>${c.theme}</b><small>Путь ${status(c)}/3</small></div></div>`
   const start=j.mode==='entry',complete=j.mode==='complete'
   const canResume=p.visited.length>0&&(p.position>0||!!p.steps[0])
   let body=''
   if(complete)body=postcard(c,true)
   else if(start){
     body=goal(s)+(canResume?`<small>Сохранённый прогресс останется.</small>${button('resume','Продолжить с точки '+(p.position+1),'primary','arrow')}${button('start','Пройти с начала','secondary')}`:button('start','Начать маршрут','primary','arrow'))+button('list','Другой город','quiet')
   }else if(s.kind==='speech'){
     body=goal(s)+button('speak','Открыть разговор','primary','mic')+(j.response?button('finish','Завершить прогулку','secondary'):'')
   }else{
     body=goal(s)+`<div class="prep"></div><div class="next-step"></div>`
   }
   side.innerHTML=head+`<div class="point-body">${body}</div>`+detail+jury
   side.scrollTop=0
   if(!complete&&!start&&s.kind!=='speech'){
     const update=()=>{$('.next-step').innerHTML=j.ready?button('advance','Идти дальше','primary','arrow'):button('skip','Уже знаю, дальше','secondary','arrow')}
     update()
     cleanupPrep=prepare($('.prep'),s,j.data.settings.translate,order=>{
       if(order)p.morning=[...order]
       j.prepare(false);save();updateTop();chime();update()
       $('.route-row small').textContent='Путь '+status(c)+'/3'
       $('.itinerary').outerHTML=`<details class="itinerary"><summary>Остановки · ${status(c)}/3</summary>${places(c)}</details>`
       map.refresh()
       $('.next-step').scrollIntoView({block:'nearest'})
     },order=>{p.morning=[...order];save(false)})
   }
 }
 function leaveOther(){
   cleanupOther?.();cleanupOther=undefined;screen=0;$('.extra-screen').hidden=true
   $('.extra-screen').replaceChildren()
   highlightNav()
 }
 function highlightNav(){
   root.querySelectorAll('nav button').forEach((b,i)=>b.setAttribute('aria-pressed',String(screen===i)))
 }
 function lockBehind(lock:boolean){
   for(const el of app.children)if(el instanceof HTMLElement && !el.matches('.lesson,dialog'))el.inert=lock
 }
 function endLesson(){
   lockBehind(false)
   if(phase==='external')o.onCancelRecording?.()
   lesson?.destroy();lesson=null;lessonStop=null;phase='';attempt=null;practice=false
   $('.lesson').hidden=true;$('.speech').replaceChildren()
 }
 function fresh(){
   endLesson();leaveOther();query='';collapsed=expanded=small=listOpen=false;app.classList.remove('collapsed','expanded','small')
   clearTimeout(toastTimer);toast.hidden=true
   map.stop();return ++transition
 }
 function country(){
   return guard(()=>{
     const prev=j.city?.cityId||null;fresh();j.country();map.country();listOpen=true;panel()
     if(prev)o.onCityChange?.({cityId:null,previousCityId:prev,reason:'country'})
   })
 }
 function select(id:string,reason='api'){
   if(dead)return false
   if(!place(id)&&!owner(id)){say('Место не найдено. Открой список городов.');return false}
   return guard(()=>{
    const previousCityId=j.city?.cityId||null
    const s=place(id),previous=j.index
    const decision=j.select(id)
    if(decision.type==='blocked'){
      say(j.ready?'Следующая точка — '+(j.index+2)+'.':'Сначала закончи остановку '+(j.index+1)+'.')
      return
    }
    if(decision.type==='repeat'){endLesson();practiceStop(s!);return}
    if(decision.type==='move'){move(previous);return}
    const t=fresh(),c=j.city!
    if(decision.type==='current'||decision.type==='focus'){
      panel();map.refresh()
      if(decision.type==='current'&&s?.kind==='speech')openLesson(s)
      else $('.point-body button')?.focus({preventScroll:true})
      return
    }
    panel()
    if(previousCityId!==c.cityId)o.onCityChange?.({cityId:c.cityId,previousCityId,reason})
    if(dead||t!==transition)return
    const redirect=decision.type==='redirect'
    if(redirect){
      say(host.clientWidth<520?`Это точка ${decision.number}. Начнём с первой.`:`Ты выбрал точку ${decision.number}. Этот маршрут начинается с точки 1. Переносим тебя к старту.`)
      o.onRouteRedirect?.({fromStopId:id,toStopId:j.stop.stopId,reason:'start-required'})
    }
    if(dead||t!==transition)return
    map.enter(redirect,()=>{if(t===transition&&!dead) $('.point-body .primary')?.focus({preventScroll:true})})
   })
 }
 function move(from:number){
   const t=fresh()
   save();chime()
   side.innerHTML=`<div class="desktop-only">${arrows()}</div><div class="bubble">${saiga()}<p>Идём к точке ${j.index+1}…</p></div>`
   $('.mobile-handle').innerHTML=arrows()
   map.walk(from,()=>{
     if(t!==transition||dead)return
     panel()
     if(j.stop.kind==='speech')openLesson(j.stop)
     else $('.prep button')?.focus({preventScroll:true})
   })
 }
 function start(resume=false){
   if(dead||map.moving||lesson||!j.start(resume))return false
   move(-1);return true
 }
 function advance(skip=false){
   if(map.moving||j.mode!=='walk'||j.index>=2)return
   if(skip)j.prepare(true)
   const old=j.index
   if(j.advance())move(old)
 }
 function baseContext(s:Stop|null){
   const task=tasks.find(t=>t.taskId===s?.lessonId)
   return {cityId:s?.cityId||null,routeId:s?.routeId||null,stopId:s?.stopId||null,
    practiceMode:practice?'repeat':'journey',taskId:task?.taskId??null,taskVersion:task?.taskVersion,promptKk:task?.promptKk,promptRu:task?.promptRu,
    expectedContent:task?.expectedContent||{},criteria,sceneState:{},navigationMode:j.mode,viewMode:map.view,
    focusStopId:s?.stopId??null,playerStopId:j.city?j.stop.stopId:null,currentAttemptId:attempt,pendingDestination:map.moving?j.stop.stopId:null}
 }
 function context():Context{
  const s=lessonStop||(j.city?j.stop:null)
  return structuredClone({...baseContext(s),...lesson?.getContext(),currentAttemptId:attempt,lessonState:phase||null,
    navigationMode:phase||j.mode,viewMode:map.view,transitionId:transition,progressByRoute:j.data.routes})
 }
 function openLesson(s:Stop,repeat=false){
   if(lesson||dead||map.moving)return
   practice=repeat;lessonStop=s;lockBehind(true)
   const p=j.data.routes[s.routeId]
   $('.lesson').hidden=false;$('.lesson').scrollTop=0;$('.finish').innerHTML=''
   $('.lesson-bar b').textContent=owner(s.cityId)!.names[0]+' · '+s.short
   $('.lesson-info').textContent=(s.lessonId==='route-library'?'Задание на схеме · ':'Учебная ситуация · ')+s.goal
   function earned(status:'checked'|'self',id:string){
     if(!lesson||dead||lessonStop!==s||heard.has(id))return
     heard.add(id)
     if(!repeat)j.answer(status)
     else{
       p[status]=true;j.data.attempts++
       if(!j.data.days.includes(day()))j.data.days.push(day())
     }
     save()
     $('.finish').innerHTML=(status==='self'?'<b>Без оценки</b>':'')+
       button(repeat?'closeLesson':'finish',repeat?'Закончить повтор':status==='self'?'Завершить самостоятельную практику':'Завершить прогулку','secondary','check')
   }
   lesson=mountSpeech($('.speech'),{
     initialTaskId:s.lessonId,hideNavigation:true,recordingMode:o.recordingMode||'internal',maxScore:o.maxScore??2,
     history,counts,translate:j.data.settings.translate,order:p.morning,
     journey:baseContext(s),onAttempt:o.onAttempt,
     onRequestRecording:o.onRequestRecording?()=>o.onRequestRecording!(api):undefined,
     phaseChange:(value,id)=>{
       phase=value;attempt=id
       if(['recording','external','asking','idle'].includes(value))$('.finish').innerHTML=''
       if(value==='ready'&&!o.onAttempt)$('.finish').innerHTML='<small>Без оценки · Прослушай запись до конца, чтобы завершить практику.</small>'
     },
     listened:id=>earned('self',id),accepted:r=>earned('checked',r.attemptId)
   })
   $('.lesson-bar button').focus({preventScroll:true});o.onLessonOpen?.(context())
 }
 function finish(){
   if(practice||!j.finish())return
   endLesson();save();chime();panel();map.refresh()
   o.onRouteComplete?.({cityId:j.city!.cityId,routeId:j.city!.routeId,status:j.response!})
 }
 function postcard(c:City,actions=false){
   const p=j.data.routes[c.routeId]
   return `<div class="postcard"><div>${art(c.stops[2].art)}${saiga('card')}</div><h2>${c.names[0]}</h2>
     <b lang="kk">${c.phrase}</b><p>${(actions?j.response==='checked':p.checked)?'Ответ проверен':'Самостоятельная практика · Без оценки'}</p></div>
     ${actions?button('country','Выбрать другой город','primary')+button('repeatSpeech:'+c.cityId,'Повторить разговор','secondary')+button('seePath','Посмотреть путь','quiet'):''}`
 }
 function practiceStop(s:Stop){
   if(!j.data.routes[s.routeId].visited.includes(Number(s.stopId.slice(-1))-1)||s.kind==='speech')return
   other(2)
   const area=$('.catalog')
   area.innerHTML=button('nav2','К упражнениям','quiet','left')+goal(s)+'<div class="prep"></div><p class="again"></p>'
   cleanupOther=prepare($('.catalog .prep'),s,j.data.settings.translate,()=>{$('.again').textContent='Готово! Позиция на маршруте сохранена.'})
 }
 function profile(){
   const d=j.data,got=cities.filter(c=>d.routes[c.routeId].card)
   return `<div class="stats">${saiga()}${[[got.length,'Города'],[d.attempts,'Устные попытки'],[d.days.length,'Дни практики']].map(([n,t])=>`<div><strong>${n}</strong>${t}</div>`).join('')}</div>
    <div class="postcards">${got.map(c=>postcard(c)).join('')||'<p>Пройди первый маршрут, чтобы получить открытку.</p>'}</div>
    ${monthView(d.days,month)}
    <h2>Настройки</h2>${[['reduce','Уменьшить движение'],['translate','Сразу показывать перевод'],['sound','Звук подтверждения']].map(([k,label])=>`<label class="pref">${label}<input type="checkbox" data-pref="${k}" ${d.settings[k]?'checked':''}></label>`).join('')}
    ${button('clear','Сбросить все данные','quiet')}${temporary?'<p>Прогресс хранится только в памяти.</p>':''}`
 }
 function other(i:number){
   leaveOther()
   if(i===0)return
   screen=i;highlightNav()
   const area=$('.extra-screen')
   area.hidden=false
   const items=i===1?cities.map(c=>c.stops[2]):cities.flatMap(c=>c.stops.filter((s,k)=>k<2&&j.data.routes[c.routeId].visited.includes(k)))
   area.innerHTML=`<div class="other-wrap"><div class="row"><h1>${titles[i]}</h1>${tool('nav0','К карте','cross')}</div><div class="catalog"></div></div>`
   $('.catalog').innerHTML=i===3?profile():`<div class="grid">${items.map(s=>{
      const c=owner(s.cityId)!,p=j.data.routes[s.routeId],k=tasks.findIndex(t=>t.taskId===s.lessonId)
      const open=p.visited.includes(2)
      return `<article>${covers[k]()}<small>${c.names[0]}</small><h2>${i===1?tasks[k].title:prepTitles[s.kind]}</h2>${button(i===2?'practice:'+s.stopId:open?'repeatSpeech:'+c.cityId:'pick:'+c.cityId,i===2||open?'Повторить':'К началу маршрута','primary')}</article>`
    }).join('')||'<p>Начни прогулку, чтобы здесь появились упражнения.</p>'}</div>`
   area.scrollTop=0
 }
 function toggleList(open:boolean){
   if(!open&&!j.city){expanded=false;small=true;panel();return}
   expanded=open;listOpen=open;small=false;query='';panel()
   if(open)$('input')?.focus({preventScroll:true})
 }
 function handle(action:string){
   const [a,id]=action.split(':')
   if(a==='stay'||a==='discard'){
     dialog.close();const fn=pendingAction;pendingAction=null;if(a==='discard')fn?.()
     return
   }
   if(a==='pick'){select(id,'list');return}
   if(a==='prev'||a==='next'){
    const i=j.city?cities.indexOf(j.city):a==='prev'?0:-1
    select(cities[(i+cities.length+(a==='prev'?-1:1))%cities.length].cityId,'arrows');return
   }
   if(a.startsWith('nav')){if(!map.moving)other(Number(a.slice(-1)));return}
   switch(a){
    case 'expand':{
     const b=$('[data-a="expand:'+id+'"]'),info=b.nextElementSibling as HTMLElement
     info.hidden=!info.hidden;b.setAttribute('aria-expanded',String(!info.hidden));break
    }
    case 'fold':collapsed=!collapsed;app.classList.toggle('collapsed',collapsed)
      $('.fold').innerHTML=collapsed?tool('fold','Открыть города','menu'):tool('fold','Свернуть панель',o.panelSide==='left'?'left':'right');break
    case 'sheet': if(expanded)toggleList(false);else if(!j.city)toggleList(true);else {small=!small;app.classList.toggle('small',small)}break
    case 'list':toggleList(!expanded);break
    case 'closeList':toggleList(false);break
    case 'plus':map.zoom(2);break
    case 'minus':map.zoom(.5);break
    case 'country':country();break
    case 'center':map.center();break
    case 'all':map.frame();break
    case 'geo':case 'path':map.switch(a);break
    case 'start':start();break
    case 'resume':start(true);break
    case 'advance':advance();break
    case 'skip':advance(true);break
    case 'speak':openLesson(j.stop);break
    case 'closeLesson':guard(()=>{endLesson();panel();$('.point-body button')?.focus({preventScroll:true})});break
    case 'finish':finish();break
    case 'seePath':map.switch('path');map.frame();small=true;app.classList.add('small');break
    case 'repeatSpeech':{
      const c=owner(id)
      if(c&&j.data.routes[c.routeId].visited.includes(2))openLesson(c.stops[2],true)
      break
    }
    case 'practice':if(place(id))practiceStop(place(id)!);break
    case 'prevMonth':case 'nextMonth':month+=a==='prevMonth'?-1:1;$('.calendar').outerHTML=monthView(j.data.days,month);$('[data-a='+a+']').focus({preventScroll:true});break
    case 'clear':confirm('Удалить прогресс всех городов, открытки и настройки?','Удалить данные',()=>{
      j.data=restore();history.clear();counts.clear();heard.clear();save();country();say('Данные удалены.')
    });break
   }
 }
 root.addEventListener('click',e=>{
  const btn=(e.target as Element).closest<HTMLElement>('[data-a]')
  if(btn){savedFocus=btn;handle(btn.dataset.a!)}
 },{signal})
 root.addEventListener('input',e=>{
   const el=e.target as HTMLInputElement
   if(el.type==='search'){query=el.value;list()}
   if(el.dataset.pref){
    j.data.settings[el.dataset.pref]=el.checked;save(false);updateTop()
   }
 },{signal})
 root.addEventListener('keydown',e=>{
   if((e as KeyboardEvent).key!=='Escape'||dialog.open)return
   if(lesson){handle('closeLesson');return}
   else if(screen)other(0)
   else if(expanded||listOpen&&j.city)toggleList(false)
   else if(!small){small=true;app.classList.add('small')}
   if(savedFocus?.isConnected)savedFocus.focus()
 },{signal})
 let touchStart=0
 const handleBar=$('.mobile-handle')
 handleBar.addEventListener('touchstart',e=>touchStart=e.touches[0].clientY,{signal,passive:true})
 handleBar.addEventListener('touchend',e=>{
   const delta=e.changedTouches[0].clientY-touchStart
   if(Math.abs(delta)<40)return
   if(delta<0){if(small&&j.city)handle('sheet');else toggleList(true)}
   else if(expanded)toggleList(false)
   else{small=true;app.classList.add('small')}
 },{signal,passive:true})
 const api:Trip={
   showCountry:country,selectCity:id=>!!owner(id)&&select(id),selectStop:id=>{if(!place(id)){say('Место не найдено. Открой список городов.');return false}return select(id)},
   startRoute:()=>start(),resumeRoute:()=>start(true),getContext:context,
   beginExternalAttempt(){
     if(!lesson||dead||o.recordingMode!=='external')throw Error('NOT_READY')
     return lesson.beginExternalAttempt()
   },
   showResult:(r:Result)=>!dead&&!!lesson?.showResult(r),
   cancelAttempt:()=>{if(!dead&&phase==='external')o.onCancelRecording?.();return !dead&&!!lesson?.cancelAttempt()},
   destroy(){
    if(dead)return
    dead=true;transition++;clearTimeout(toastTimer);map.destroy();events.abort()
    cleanupPrep?.();cleanupOther?.();endLesson();history.clear();audioCtx?.close()
    pendingAction=null;host.remove()
   }
 }
 panel();highlightNav()
 if(o.initialCityId)select(o.initialCityId,'initial')
 if(temporary)say('Прогресс сохранится только до закрытия страницы.')
 return api
}
