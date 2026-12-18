import {tasks,sceneController,initialScene,park,school,library,at,svg,backpack,storyArt} from 'virtual:speech'
import {ico} from './art'
import type {Stop} from '../data/routes'
const words=['Тура жүр','Саябаққа дейін жүр','Оңға бұрыл']
export const prepTitles={park:'Найди парк',steps:'Собери путь',star:'Особая примета',blue:'Узнай предмет',match:'Утренние слова',order:'Что сначала?',speech:'Рассказ'}
const actions=['иди прямо','дойди до парка','поверни направо']
const choose=(i:number,pic:string,word:string,desc:string,selected:boolean)=>`<button data-choose="${i}" aria-pressed="${selected}" title="${desc}">${pic}<b>${word}</b></button>`
export function prepare(panel:HTMLElement,stop:Stop,translate:boolean,ok:(order?:string[])=>void,onOrder?:(order:string[])=>void){
 let picked=-1,selected=-1,seq=[2,0,1],solved=false,matched=0,msg='',controller:any
 const type=stop.kind
 const task=tasks.find(t=>t.taskId===stop.lessonId)
 const state=initialScene(task,false)
 function finish(){
   if(!solved){solved=true;ok(type==='order'?state.order:undefined)}
 }
 const choices=()=>{
   if(type==='park')return [school,park,library].map((s,i)=>choose(i,svg('0 0 160 150',i===2?at(80,35,.64,s):at(13,47,1,s)),
    ['мектеп','саябақ','кітапхана'][i]+(translate?'<small>'+['школа','парк','библиотека'][i]+'</small>':''),['Здание с флагом','Деревья и скамейка','Здание с книгой'][i],picked===i)).join('')
   if(type==='blue')return ['Красный','Синий','Зелёный'].map((s,i)=>choose(i,svg('0 0 320 340',at(160,170,1,backpack(false,false))).replace('<svg ',`<svg style="filter:hue-rotate(${[143,0,-88][i]}deg)" `),s,s,picked===i)).join('')
   if(type==='match')return ['оянамын','жуынамын'].map((s,i)=>choose(i,svg('0 0 300 200',storyArt(i?'wake':'wash')),i?'Картинка 2':'Картинка 1',i?'Просыпается':'Умывается',picked===i)).join('')
   return ''
 }
 function paint(){
  const change=`<button data-translate>${translate?'Скрыть перевод':'Показать перевод'}</button>`
  let html=''
  if(type==='match')html=`<p>Выбери картинку для слова <b lang="kk">${matched?'жуынамын':'оянамын'}</b> ${translate?(matched?'— умываюсь':'— просыпаюсь'):''}</p><div class="options">${choices()}</div>${change}`
  if(type==='blue'||type==='park')html=`<div class="options">${choices()}</div>${type==='park'?change:''}`
  if(type==='steps'){
    let n=0
    while(n<3&&seq[n]===n)n++
    html=`<div class="smallmap">${svg('0 0 310 135',`<rect width="310" height="135" rx="16" fill="#cee4ad"/><path d="M85 135V26H310" stroke="#fff3d4" stroke-width="36" fill="none"/><path d="M85 126V26H275" fill="none" stroke="#23765a" stroke-width="5" stroke-dasharray="5 7"/>${at(6,52,.49,park)}${at(233,32,.27,library)}`)}
      <b style="left:${[27,27,27,83][n]}%;top:${[87,55,20,20][n]}%">➤</b></div>
      <small>Выбери две строки, чтобы поменять их местами.</small>
      ${seq.map((id,i)=>`<button class="step" data-choose="${i}" aria-pressed="${picked===i}">${i+1}. ${words[id]}${translate?'<small>'+actions[id]+'</small>':''}</button>`).join('')}${change}`
  }
  if(type==='star'||type==='order')html=`<div class="mini-scene scene"></div>${type==='star'?'<p>Что отличает этот рюкзак?</p><div class="opts"><button data-choose="0">Книга</button><button data-choose="1">Жёлтая звезда</button></div>':''}`
  panel.innerHTML=html+'<p class="explain" role="status"></p>'
  if(type==='star'||type==='order')controller=sceneController(panel.querySelector('.mini-scene'),task,state,()=>null,()=>translate)
  panel.querySelector('.explain')!.textContent=msg
 }
 paint()
 panel.onclick=e=>{
   const btn=(e.target as Element).closest('button')
   if(!btn)return
   if(btn.closest('.mini-scene')){
     controller.click(e)
     if(type==='order')onOrder?.(state.order)
     if(type==='order'&&btn.dataset.act==='check'&&state.order.join()===task.expectedContent.order.join())finish()
     return
   }
   if(btn.hasAttribute('data-translate')){translate=!translate;paint();panel.querySelector<HTMLButtonElement>('[data-translate]')?.focus();return}
   if(btn.dataset.choose===undefined)return
   const i=Number(btn.dataset.choose)
   picked=i
   if(type==='match'){
     if(solved)return
     if(i===1-matched){matched++;msg=matched===2?'Оба слова на месте!':'Верно! Теперь второе слово.';if(matched===2)finish();picked=-1}
     else msg='Посмотри, где вода и где кровать.'
   }else if(type==='steps'){
     if(selected>=0&&i!==selected){
       ;[seq[i],seq[selected]]=[seq[selected],seq[i]]
       selected=picked=-1
       const err=seq.findIndex((v,k)=>v!==k)
       msg=err<0?'Верно, парк до поворота.':err===0?'Сначала иди прямо.':'Парк встретится до поворота.'
       if(err<0)finish()
     }else selected=i
   }else{
     if(i===1){msg=({park:'Саябақ — парк',blue:'Көк — синий',star:'Сары жұлдыз — жёлтая звезда'})[type];finish()}
     else msg=type==='park'?(i===0?'Это школа. Ищи деревья и скамейку.':'Это библиотека. Ищи деревья и скамейку.'):'Посмотри ещё раз на рюкзак.'
   }
   if(type==='star'){
    panel.querySelector('.explain')!.textContent=msg
   }else{
    const before=panel.querySelector<HTMLElement>('.smallmap b')?.style.cssText
    paint()
    if(before&&!panel.closest('.muted')&&!matchMedia('(prefers-reduced-motion:reduce)').matches){
      const b=panel.querySelector<HTMLElement>('.smallmap b')!,after=b.style.cssText
      b.style.cssText=before;b.getBoundingClientRect();b.style.cssText=after
    }
   }
   panel.querySelector<HTMLButtonElement>('[data-choose="'+i+'"]')?.focus({preventScroll:true})
 }
 return ()=>{controller?.dispose();panel.onclick=null}
}
