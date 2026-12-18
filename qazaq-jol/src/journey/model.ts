import {cities,owner,place} from '../data/routes.ts'
import type {City} from '../data/routes.ts'

type Step='done'|'skipped'|null
type Status='checked'|'self'
export interface Progress {
 position:number;visited:number[];steps:Step[];self:boolean;checked:boolean;card:boolean
 morning?:string[]
}
export interface Saved {
 routes:Record<string,Progress>;days:string[];attempts:number
 settings:{reduce:boolean;sound:boolean;translate:boolean}
}
export function day(date=new Date()){
 return new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Almaty',year:'numeric',month:'2-digit',day:'2-digit'}).format(date)
}
export function restore(raw?:string|null):Saved{
 const data:Saved={routes:{},days:[],attempts:0,settings:{reduce:false,sound:false,translate:false}}
 let old:any
 try{old=JSON.parse(raw||'{}')}catch{old=null}
 for(const c of cities){
   const p=old?.routes?.[c.routeId]
   const clean:Progress={position:0,visited:[],steps:[null,null,null],self:false,checked:false,card:false}
   data.routes[c.routeId]=clean
   if(!Array.isArray(p?.steps)||p.steps.length!==3||!p.steps.every(v=>[null,'done','skipped'].includes(v)))continue
   if(![0,1,2].includes(p.position)||p.steps.slice(0,p.position).includes(null)||p.steps.slice(p.position+1).some(Boolean))continue
   if(p.steps[2] && (p.steps[2]!=='done'||!(p.self===true||p.checked===true)||p.card!==true)) continue
   clean.steps=p.steps;clean.position=p.position
   clean.visited=[0,1,2].filter(i=>Array.isArray(p.visited)&&p.visited.includes(i)&&i<=p.position)
   clean.card=!!p.steps[2];clean.self=p.self===true;clean.checked=p.checked===true
   if(Array.isArray(p.morning)&&p.morning.length===4&&p.morning.every(x=>typeof x==='string')&&[...p.morning].sort().join()==='eat,go,wake,wash')clean.morning=p.morning
 }
 if(Array.isArray(old?.days))data.days=[...new Set<string>(old.days.filter(v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)))]
 if(Number.isSafeInteger(old?.attempts)&&old.attempts>0)data.attempts=old.attempts
 for(const key of Object.keys(data.settings))data.settings[key]=old?.settings?.[key]===true
 return data
}
export class Journey {
 data:Saved
 city:City|null=null
 mode:'country'|'entry'|'walk'|'complete'='country'
 index=0
 ready=false
 response:Status|null=null
 constructor(data=restore()){this.data=data}
 get stop(){return this.city!.stops[this.index]}
 get progress(){return this.data.routes[this.city!.routeId]}
 get total(){return Object.values(this.data.routes).reduce((sum,p)=>sum+p.steps.filter(Boolean).length,0)}
 country(){this.city=null;this.index=0;this.mode='country';this.ready=false;this.response=null}
 // Идентификатор места определяет город. Движок камеры сюда не пишет.
 select(id:string){
   const s=place(id), city=owner(s?.cityId??id)
   if(!city)return {type:'unknown'}
   const n=s?city.orderedStopIds.indexOf(id):0
   if(s&&city===this.city&&this.mode==='walk'){
     if(n===this.index)return {type:'current'}
     if(n<this.index)return {type:'repeat'}
     if(n===this.index+1&&this.advance())return {type:'move'}
     return {type:'blocked'}
   }
   if(this.mode==='entry'&&this.city===city&&s&&n===0)return {type:'focus'}
   this.city=city;this.mode='entry';this.index=0;this.ready=false;this.response=null
   return {type:n?'redirect':'entry',number:n+1}
 }
 start(resume=false){
   if(this.mode!=='entry'||!this.city||resume&&!this.progress.visited.length)return false
   this.index=resume?this.progress.position:0
   this.mode='walk';this.ready=!!(resume&&this.progress.steps[this.index])
   this.visit();return true
 }
 private visit(){
   const p=this.progress
   if(!p.visited.includes(this.index))p.visited.push(this.index)
   p.position=Math.max(this.index,p.position)
 }
 prepare(skip:boolean){
   if(this.mode!=='walk'||this.index>1)return false
   if(this.progress.steps[this.index]!=='done')this.progress.steps[this.index]=skip?'skipped':'done'
   this.ready=true;return true
 }
 advance(){
   if(this.mode!=='walk'||!this.ready||this.index>=2)return false
   this.index++;this.ready=false;this.visit();return true
 }
 answer(status:Status){
   if(this.mode!=='walk'||this.index!==2)return false
   this.response=status;this.progress[status]=true
   this.data.attempts++
   const today=day()
   if(!this.data.days.includes(today))this.data.days.push(today)
   return true
 }
 finish(){
   if(this.index!==2||this.mode!=='walk'||!this.response)return false
   this.progress.steps[2]='done';this.progress.card=true;this.mode='complete';return true
 }
}
