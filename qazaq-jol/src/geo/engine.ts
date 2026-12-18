import {cities} from '../data/routes'
import type {Point,City} from '../data/routes'
import {countryArt,project,bounds,box} from './terrain'
import {walkArt,pos} from '../scenes/walk'
import {ico,saiga,art} from '../scenes/art'
import type {Journey} from '../journey/model'
type Camera={x:number;y:number;k:number}
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v))
const ease=(t:number)=>t*t*(3-2*t)
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t
const pano=countryArt()
export class CameraMap {
 host:HTMLElement
 j:Journey
 selectedRoute?:string
 view:'geo'|'path'='geo'
 cam:Camera={...bounds,k:1}
 private w=0;private h=0;private base=1
 private world:SVGGElement;private markers:HTMLElement;private hero:HTMLElement
 private layer='';private signature='';private ro:ResizeObserver
 private cameraFrame=0;private walkFrame=0;private tracking=true
 private pointer=new Map<number,Point>();private moved=false;private down:Point=[0,0]
 private signals=new AbortController()
 private currentStep=0;private activeCity='';private focus=true
 private detail=false;private motion=false
 private onChange:()=>void
 private reduce:()=>boolean
 private select:(id:string)=>void
 private get mobile(){return this.w<650&&this.h>this.w*.75}
 private get route(){return this.view==='path'&&!!this.j.city}
 get moving(){return this.motion}
 constructor(el:HTMLElement,j:Journey,select:(id:string)=>void,change:()=>void,reduce:()=>boolean, private catalog=cities, private schematicOnly=false){
  this.host=el;this.j=j;this.select=select;this.onChange=change;this.reduce=reduce
  el.innerHTML=`<svg class="world" aria-hidden="true"><g></g></svg><div class="pins"></div><div class="hero" hidden>${saiga()}</div>`
  this.world=el.querySelector('g')!;this.markers=el.querySelector('.pins')!;this.hero=el.querySelector('.hero')!
  const signal=this.signals.signal
  el.addEventListener('pointerdown',this.press,{signal})
  el.addEventListener('pointermove',this.drag,{signal})
  el.addEventListener('pointerup',this.up,{signal})
  el.addEventListener('pointercancel',this.up,{signal})
  el.addEventListener('click',e=>{
    if(this.moved&&e.detail!==0)return
    const btn=(e.target as Element).closest<HTMLButtonElement>('[data-marker]')
    if(!btn)return
    const id=btn.dataset.marker!
    if(btn.dataset.cluster)this.fly(this.geoCity(this.catalog.find(c=>c.cityId===id)!),420)
    else this.select(id)
  },{signal})
  el.addEventListener('wheel',e=>{e.preventDefault();const r=el.getBoundingClientRect();this.zoom(Math.exp(-clamp(e.deltaY,-300,300)*.004),e.clientX-r.left,e.clientY-r.top)},{passive:false,signal})
  el.addEventListener('keydown',e=>{
    const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key]
    if(delta){e.preventDefault();this.free();this.cam.x+=delta[0]*80/this.cam.k;this.cam.y+=delta[1]*80/this.cam.k;this.paint()}
    if(['+','=','-'].includes(e.key)){e.preventDefault();this.zoom(e.key==='-'?.5:2)}
  },{signal})
  this.resize();this.ro=new ResizeObserver(()=>this.resize());this.ro.observe(el)
  document.fonts?.ready.then(()=>{if(!signal.aborted)this.paint()})
 }
 private press=(e:PointerEvent)=>{
   if(e.button!==0)return
   const p:Point=[e.clientX,e.clientY]
   if(!this.pointer.size){this.moved=false;this.down=p}
   this.pointer.set(e.pointerId,p)
   if(this.pointer.size>1){this.moved=true;this.free()}
   if(e.pointerType==='touch'){try{(e.target as Element).setPointerCapture(e.pointerId)}catch{}}
 }
 private drag=(e:PointerEvent)=>{
   const p=this.pointer.get(e.pointerId);if(!p)return
   if(e.pointerType==='mouse'&&e.buttons===0){this.pointer.delete(e.pointerId);return}
   if(!this.moved&&Math.hypot(this.down[0]-e.clientX,this.down[1]-e.clientY)<6)return
   if(!this.moved){this.free();this.moved=true}
   try{this.host.setPointerCapture(e.pointerId)}catch{}
   const other=[...this.pointer].find(([id])=>id!==e.pointerId)?.[1]
   const dx=e.clientX-p[0],dy=e.clientY-p[1]
   if(other){
     const dist=Math.max(1,Math.hypot(other[0]-p[0],other[1]-p[1]))
     const r=this.host.getBoundingClientRect()
     this.zoom(Math.hypot(other[0]-e.clientX,other[1]-e.clientY)/dist,(other[0]+p[0])/2-r.left,(other[1]+p[1])/2-r.top)
   }
   this.cam.x-=dx/this.cam.k/(other?2:1);this.cam.y-=dy/this.cam.k/(other?2:1)
   this.pointer.set(e.pointerId,[e.clientX,e.clientY]);this.paint()
 }
 private up=(e:PointerEvent)=>{this.pointer.delete(e.pointerId)}
 private free(){cancelAnimationFrame(this.cameraFrame);this.tracking=false;this.focus=false;this.onChange()}
 zoom(mult:number,x=this.w/2,y=this.h/2){
   this.free()
   const {k}=this.cam
   const next=clamp(k*mult,this.route?this.fitPath().k*.76:this.base*.78,this.route?3.5:this.schematicOnly?this.base*5:180000)
   this.cam.x+=(x-this.w/2)*(1/k-1/next)
   this.cam.y+=(y-this.h/2)*(1/k-1/next);this.cam.k=next
   this.paint()
 }
 private resize(){
   if(!this.host.clientWidth||!this.host.clientHeight)return
   const old=this.mobile,scale=this.base
   this.w=this.host.clientWidth;this.h=this.host.clientHeight
   this.base=Math.max(.5,Math.min((this.w-(this.w<550?42:125))/bounds.w,(this.h-(this.h<450?115:200))/bounds.h))
   if(this.route&&old!==this.mobile){this.layer='';this.focus=true}
   if(this.focus&&!this.motion){this.cam=this.target()}
   else if(!this.route&&this.cam.k<scale*1.05)this.cam.k=this.base
   this.paint()
 }
 private fitPath(){
   const b=box(pos(this.j.city!,this.mobile))
   return {x:b.x,y:b.y-36,k:Math.max(.16,Math.min((this.w-132)/(b.w+105),(this.h-(this.h<450?160:238))/(b.h+50),1.25))}
 }
 private target():Camera{
   if(!this.j.city)return {...bounds,k:this.base}
   if(!this.route)return this.geoCity(this.j.city)
   const [x,y]=pos(this.j.city,this.mobile)[this.j.index], fit=this.fitPath()
   if(this.schematicOnly){
    if(this.mobile){
      const scale=Math.min(.56,(this.w-134)/485,Math.max(.18,(this.h-242)/940))
      const top=Math.min(165,this.h*.36)
      const origin=220+(this.h/2-top)/scale
      return {x:395,y:lerp(origin,y-30,.16),k:scale}
    }
    return {...fit,k:Math.min(fit.k,Math.max(.4,(this.w-270)/730)),y:420}
   }
   if(this.mobile)return {x:x+(this.j.index===1?-62:62),y:y+(this.j.index===2?-20:12),k:Math.min(1.05,this.w/475)}
   return {...fit,x:lerp(fit.x,x,.46),y:lerp(fit.y,y,.4),k:Math.min(1.32,fit.k*1.38)}
 }
 private geoCity(c:City){
   if(this.schematicOnly){const [x,y]=project(c.coordinates);return {x,y,k:this.base*2}}
   const b=box(c.stops.map(s=>project(s.coordinates)))
   return {...b,k:Math.min(Math.max(120,this.w-239)/b.w,Math.max(100,this.h-330)/b.h,145000)}
 }
 private fly(to:Camera,duration:number,after?:()=>void){
   cancelAnimationFrame(this.cameraFrame)
   const from={...this.cam},start=performance.now()
   const step=(now:number)=>{
     const t=duration&&!this.reduce()?clamp((now-start)/duration,0,1):1
     const f=ease(t)
     this.cam={x:lerp(from.x,to.x,f),y:lerp(from.y,to.y,f),k:Math.exp(lerp(Math.log(from.k),Math.log(to.k),f))}
     this.paint()
     if(t<1)this.cameraFrame=requestAnimationFrame(step)
     else after?.()
   }
   step(start)
 }
 country(){
   this.stop();this.view='geo';this.focus=true;this.activeCity=''
   this.cam=this.target();this.paint();this.onChange()
 }
 enter(redirect:boolean,done:()=>void){
   const same=this.route&&this.activeCity===this.j.city!.cityId
   this.stop();this.activeCity=this.j.city!.cityId;this.currentStep=0;this.focus=true;this.tracking=true
   if(same){this.fly(this.target(),redirect?550:400,done);return}
   if(this.route||this.cam.k>this.base*16)this.cam={...bounds,k:this.base}
   this.view='geo';this.paint();this.onChange()
   const c=this.j.city!,area=this.geoCity(c)
   // Сначала центрируем район, затем увеличиваем масштаб.
   const start=performance.now(),from={...this.cam}
   const phase=(now:number)=>{
     const t=this.reduce()?1:clamp((now-start)/(redirect?510:720),0,1)
     const p=ease(Math.min(1,t*2.55))
     this.cam={x:lerp(from.x,area.x,p),y:lerp(from.y,area.y,p),k:Math.exp(lerp(Math.log(from.k),Math.log(area.k),ease(t)))}
     this.paint()
     if(t<1)this.cameraFrame=requestAnimationFrame(phase)
     else {
       this.view='path';this.cam=this.fitPath();this.paint();this.onChange()
       this.fly(this.target(),redirect?320:470,done)
     }
   }
   phase(start)
 }
 switch(mode:'geo'|'path'){
   if(!this.j.city||this.motion)return
   this.stop();this.view=mode;this.tracking=true;this.focus=true
   this.cam=this.target();this.paint();this.onChange()
 }
 frame(){
   if(!this.j.city){this.country();return}
   this.focus=false;this.tracking=false
   this.fly(this.route?this.fitPath():this.geoCity(this.j.city),350)
 }
 center(){
  if(!this.j.city)return this.country()
  this.focus=true;this.tracking=true
  this.fly(this.target(),400)
 }
 private screen([x,y]:Point):Point{return [(x-this.cam.x)*this.cam.k+this.w/2,(y-this.cam.y)*this.cam.k+this.h/2]}
 refresh(){this.signature="";this.paint()}
 private paint(){
   const {x,y,k}=this.cam
   const key=this.route?this.j.city!.stops[0].stopId+this.mobile:'geo'
   if(this.layer!==key){
    this.layer=key;this.signature=''
    this.world.innerHTML=this.route?walkArt(this.j.city!,this.mobile):pano
   }
   this.host.classList.toggle('path',this.route)
   this.host.classList.toggle('zoomed',!this.route&&k>this.base*12)
   this.world.style.opacity=String(this.route?1:clamp((this.base*12-k)/(this.base*6),0,1));this.world.style.display=!this.route&&k>this.base*12?'none':''
   this.world.setAttribute('transform',`translate(${this.w/2} ${this.h/2}) scale(${k}) translate(${-x} ${-y})`)
   this.mark()
   if(!this.motion){
     this.hero.hidden=!this.route
     if(this.route){
       this.currentStep=this.j.index;this.setHero(pos(this.j.city!,this.mobile)[this.currentStep],false)
       this.segments().forEach((s,i)=>s.style.strokeDasharray=i<this.currentStep?'none':'0 4000')
     }
   }
 }
 private mark(){
   const j=this.j, k=this.cam.k
   const list:{key:string;p:Point;body:string;group:boolean;title:string;cls:string}[]=[]
   let lines=''
   if(this.detail?k<this.base*100:k>this.base*122)this.detail=!this.detail
   for(const c of this.route?[j.city!]:this.catalog){
    const p=j.data.routes[c.routeId]
    const dots=this.route?pos(c,this.mobile):c.stops.map(s=>project(s.coordinates))
    const points=dots.map(a=>this.screen(a))
    const b=box(points)
    const detail=this.route||!this.schematicOnly&&(this.detail||b.w>94||b.h>120)
    if(!detail){
     const group=!this.schematicOnly&&k>this.base*6
     const n=p.steps.filter(Boolean).length
     const center=this.screen(group?boxCenter(dots):project(c.coordinates))
     // Сохраняем географический якорь выноской, если кнопки масштаба закрывают маркер.
     const [cx,cy]=center
     if(this.schematicOnly && this.w<740 && k<this.base*1.7){
       const gap=this.w<560?47:62
       const split=(project(this.catalog[1].coordinates)[0]+project(this.catalog[2].coordinates)[0])/2
       const midpoint=this.screen([split,0])[0]
       if(c===this.catalog[1])center[0]=Math.max(cx,midpoint+gap)
       if(c===this.catalog[2])center[0]=Math.min(cx,midpoint-gap)
     }
     const nearControls=this.w>=650?Math.abs(cy-this.h*.46)<174:cy>this.h-248
     if(this.schematicOnly&&cx!==center[0]){
       lines+='<path d="M'+cx+' '+cy+'H'+center[0]+'" stroke="#416d5e" stroke-width="1.5"/>'
     }
     if(!this.schematicOnly&&cx>=this.w-113&&cx<=this.w+30&&cy>0&&cy<this.h&&nearControls){
       center[0]=this.w-144
       lines+=`<path d="M${cx} ${cy}H${center[0]}" stroke="#416d5e" stroke-width="1.5"/><circle cx="${cx}" cy="${cy}" r="4" fill="#135243"/>`
     }
     list.push({key:c.cityId,p:center,group,title:group?'Приблизить три места в городе '+c.names[0]:c.names[0]+' — '+n+' из '+p.steps.length,cls:'city-pin',
       body:`<span class="badge" style="--progress:${n*360/p.steps.length}deg">${art(c.illustration)}</span><b>${c.names[0]}${group?' · 3':''}</b>`})
     continue
    }
    if(!this.route&&Math.abs(b.x-this.w/2)<this.w+b.w&&Math.abs(b.y-this.h/2)<this.h+b.h)
     lines+=`<polyline points="${points.join(' ')}" stroke="#5b8968" stroke-dasharray="5 7" stroke-width="3" fill="none"/>`
    const boxes:number[][]=[]
    const indexes=c.stops.map((_,i)=>i)
    if(c===j.city)indexes.unshift(...indexes.splice(j.index,1))
    for(const i of indexes){
     const s=c.stops[i],point=points[i], [x,y]=point
     const active=c===j.city&&j.index===i,unlocked=c===j.city&&j.mode==='walk'&&j.index+1===i&&j.ready
     const number=s.number??i+1,last=s.final??i===2
     const done=!!p.steps[number-1],locked=number!==1&&!done&&!active&&!unlocked
     let px=x,py=y
     const name=active?(number===1?'Бастау · Старт':'Ты здесь'):number===1?'Бастау · Старт':unlocked?'Перейти':done?'Пройдено':''
     const visible=x>=-18&&x<=this.w+18&&y>=-18&&y<=this.h+18
     const lanes=!this.route&&(this.h<565||this.w<520)
     const compact=this.route&&(this.schematicOnly?!active&&(this.mobile||this.w<750):this.mobile&&k<.5)
     if(visible&&!this.schematicOnly){
       const min=compact?34:Math.min(106,this.w/3)
       px=clamp(x,min,this.w-min);py=clamp(y,compact?80:Math.min(this.h*.44,178),Math.max(167,this.h-(this.mobile?83:148)))
       const gap=compact?63:135
       for(const offset of [0,gap,-gap,2*gap,-2*gap]){
         const vy=py+offset
         if(vy<(compact?70:Math.min(this.h*.42,166))||vy>this.h-(this.mobile?65:132))continue
         if(!boxes.some(([l,t])=>Math.abs(l-px)<(compact?72:218)&&Math.abs(t-vy)<gap)){py=vy;break}
       }
       if(boxes.some(([l,t])=>Math.abs(l-px)<200&&Math.abs(t-py)<gap)){
        px=clamp(x>this.w/2?x-82:x+82,33,this.w-33)
        py=clamp(py+48,36,this.h-36)
       }
       if(lanes){
         px=this.w<440?37:56
         py=96+i*Math.max(63,Math.min(95,(this.h-208)/2))
       }
       boxes.push([px,py])
       if(Math.abs(px-x)+Math.abs(py-y)>1)lines+=`<path d="M${x} ${y}L${px} ${py}" stroke="#416d5e" stroke-width="1.5"/><circle cx="${x}" cy="${y}" r="4" fill="#135243"/>`
     }
     if(this.schematicOnly&&visible&&active){
       px=clamp(x,Math.min(103,this.w/3),this.w-Math.min(103,this.w/3))
       py=clamp(y,Math.min(this.h*.46,157),this.h-75)
     }
     const cls=['place',number===1?'first':'',last?'last':'',active?'here':'',done?'passed':'',unlocked?'next':'',compact?'mini':'',lanes?'lane':''].join(' ')
     list.push({key:s.stopId,p:[px,py],group:false,title:`${c.names[0]} · ${number}. ${s.names[0]} ${name}`,cls,
      body:`<span class="placard">${art(s.art)}<span>${name?`<small>${name}</small>`:''}${s.short}</span></span><b>${number}${locked||unlocked||done||last?`<i>${ico(done?'check':unlocked?'arrow':locked?'lock':'flag')}</i>`:''}</b>`})
    }
   }
   const sig=list.map(m=>m.key+m.cls+m.title).join('|')
   if(this.signature!==sig){
    this.signature=sig
    this.markers.innerHTML='<svg class="links"></svg>'+list.map(m=>`<button class="${m.cls}" data-marker="${m.key}" ${m.group?'data-cluster="1"':''} title="${m.title}" aria-label="${m.title}">${m.body}</button>`).join('')
   }
   this.markers.firstElementChild!.innerHTML=lines
   list.forEach((m,i)=>{
     const el=this.markers.children[i+1] as HTMLElement
     if(this.schematicOnly&&!this.route){
       el.classList.toggle('selected',this.selectedRoute===this.catalog[i].routeId)
     }
     const [x,y]=m.p,off=x< -30||x>this.w+30||y< -30||y>this.h+50
     el.hidden=off
     if(!off)el.style.transform=`translate(${x}px,${y}px) translate(-50%,-50%)`
   })
   this.host.classList.toggle('cities',!this.route&&list.length===3)
 }
 private segments(){return Array.from(this.world.querySelectorAll<SVGPathElement>('[id^=seg]'))}
 private setHero(p:Point,flip:boolean,offset=0,lean=0){
   const [x,y]=this.screen(p)
   if(this.mobile&&this.j.index===0)flip=true
   this.hero.style.transform=`translate(${x+(this.mobile&&this.j.index===0?63:-72)+offset}px,${y+13}px) translate(-50%,-50%) scaleX(${flip?-1:1}) rotate(${lean}deg)`
 }
 walk(from:number,done:()=>void){
   this.stop();this.view='path';this.activeCity=this.j.city!.cityId;this.focus=true;this.tracking=true
   const to=this.j.index
   const points=pos(this.j.city!,this.mobile)
   this.cam=this.target()
   if(from>=0&&!this.schematicOnly){const [x,y]=points[from];this.cam={...this.cam,x:x+(this.mobile?(from===1?-62:62):0),y}}
   this.paint()
   const path=this.segments()[Math.max(0,from)]
   const length=path.getTotalLength()
   const start=performance.now(),target=this.target(),origin=this.cam,portrait=this.mobile
   this.motion=true;this.hero.classList.add('stepping');this.onChange()
   const run=(now:number)=>{
    const t=this.reduce()||this.mobile!==portrait?1:clamp((now-start)/(from<0?530:1740),0,1),p=ease(t)
    const v=path.getPointAtLength(p*length),future=path.getPointAtLength(Math.min(length,p*length+2))
    if(this.tracking&&this.mobile===portrait){
     this.cam={x:lerp(origin.x,target.x,p),y:lerp(origin.y,target.y,p),k:target.k}
     this.paint()
    }
    if(from>=0)path.style.strokeDasharray=`${length*p} 5000`
    this.setHero(from<0?points[to]:[v.x,v.y],from>=0&&future.x<v.x,from<0?(this.mobile&&to===0?35:-44)*(1-p):0,from<0?0:Math.atan2(future.y-v.y,Math.abs(future.x-v.x))*11)
    if(t<1)this.walkFrame=requestAnimationFrame(run)
    else {this.stop();if(this.focus)this.cam=this.target();this.paint();done()}
   }
   run(start)
 }
 stop(){cancelAnimationFrame(this.cameraFrame);cancelAnimationFrame(this.walkFrame);this.motion=false;this.hero.classList.remove('stepping')}
 destroy(){this.stop();this.ro.disconnect();this.signals.abort();this.pointer.clear()}
}
function boxCenter(p:Point[]):Point{const b=box(p);return [b.x,b.y]}

