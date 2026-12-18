import {words,type Word} from './words.ts'
export type Reaction='cheer'|'oops'|'bump'
export type Cue='coin'|'jump'|'hit'|'wrong'|'good'|'tap'|'start'|'end'
export type Item={type:'coin'|'low'|'high',at:number,lane:number,done?:boolean}
export type Quiz={word:Word,choices:string[],spoken:string[],at:number}
export const laneWidth=2.5
export function coinHeight(at:number,t:number){
 return .91+.075*Math.cos(t*2.6+at)
}
// Test the coin against the runner's central body, in world units.
export function touchingCoin(item:Item,distance:number,x:number,y:number,crouch:boolean,time:number){
 const dx=(x-item.lane)*laneWidth
 const dz=item.at-distance
 const h=coinHeight(item.at,time)
 const dy=Math.max(0,y+.23-h,h-y-(crouch?.99:1.84))
 return (dx/.665)**2+(dz/.48)**2+(dy/.52)**2<=1
}
export type Action='left'|'right'|'jump'|'down'
export function shuffled<T>(values:T[]){
 const a=values.slice()
 for(let i=a.length-1;i>0;i--){
  const j=Math.floor(Math.random()*(i+1))
  ;[a[i],a[j]]=[a[j],a[i]]
 }
 return a
}
export function swipe(dx:number,dy:number):Action|undefined{
 if(Math.max(Math.abs(dx),Math.abs(dy))<20)return
 return Math.abs(dx)>Math.abs(dy)?dx>0?'right':'left':dy<0?'jump':'down'
}
export class Run {
 distance=0; coins=0; bonus=0; combo=0; maxCombo=0; correct=0; hearts=3
 lane=0; x=0; y=0; velocity=0; crouch=0; time=0; hits=0
 private laneSpeed=6
 items:Item[]=[]
 deck:Word[]=[]
 quiz!:Quiz
 toast='';remaining=0; positive=true
 mistakes:(Word&{given:string})[]=[]
 sound:(s:Cue)=>void=()=>{}
 voice=false
 reaction:Reaction='cheer'
 reactionAt=-10
 landedAt=-10
 get age(){return this.time-this.reactionAt}
 get ending(){return this.hearts===0&&this.age<1.24}
 get slow(){return this.reaction!=='bump'&&this.age<1.10}
 selected=false
 heard=''
 burst=0
 get waiting(){return this.voice&&this.asking&&!this.selected}
 get options(){return this.voice?this.quiz.spoken:this.quiz.choices}
 get prompt(){return this.voice?this.quiz.word.ru:this.quiz.word.kk}
 setVoice(enable:boolean){
  this.voice=enable;this.heard='';this.selected=false
 }
 select(index:number,spoken=false){
  if(!this.asking||index<0||index>2)return
  this.lane=index-1
  this.laneSpeed=spoken?9:6
  this.selected=true
  this.heard=spoken?this.quiz.spoken[index]:''
 }
 get score(){return Math.floor(this.distance)+this.bonus+this.coins*5}
 get level(){return Math.min(10,1+Math.floor(this.distance/135))}
 get asking(){return this.quiz.at-this.distance<33}
 get speed(){
  if(this.waiting)return Math.max(0,Math.min(5.8,this.quiz.at-this.distance-5))
  if(this.voice&&!this.asking)return Math.min(10,7.5+this.level*.28)
  return this.asking?6.8+this.level*.38:9+this.level*1.02
 }
 constructor(){this.extend(0)}
 extend(start:number){
  const first=start===0
  const rows=first?1:this.level>=5?3:2
  let pos=start+(first?23:21)
  this.items=this.items.filter(item=>!item.done&&item.at>start)
  for(let r=0;r<rows;r++){
   const lanes=first?[1,0,-1]:shuffled([-1,0,1])
   const double=!first&&Math.random()<.21+this.level*.05
   this.items.push({type:!first&&Math.random()<.42?'high':'low',at:pos,lane:lanes[0]})
   if(double)this.items.push({type:'low',at:pos,lane:lanes[2]})
   for(let i=0;i<6;i++)this.items.push({type:'coin',at:pos-16+2.48*i,lane:lanes[1]})
   pos+=21
  }
  if(!this.deck.length)this.deck=shuffled(words)
  const word=this.deck.pop()!
  const cards=shuffled([word,...shuffled(words.filter(w=>w!==word)).slice(0,2)])
  this.quiz={at:pos+19,word,choices:cards.map(w=>w.ru),spoken:cards.map(w=>w.kk)}
  this.heard='';this.selected=false
 }
 command(c:string){
  // Voice names absolute lanes. At a gate give time to confirm with «алға».
  const lane=['солға','ортаға','оңға'].indexOf(c)
  if(lane>=0){
   this.lane=lane-1
   // Keep a continuous sweep even when one command crosses both lanes.
   this.laneSpeed=Math.abs(this.lane-this.x)>1?11:9
   if(this.asking)this.selected=false
  }
  else if(c==='секір')this.move('jump')
  else if(c==='еңкей')this.move('down')
  else if(c==='алға'&&this.waiting)this.select(this.lane+1)
 }
 move(a:Action){
  if(!this.hearts)return
  if(a==='left'||a==='right'){
   this.laneSpeed=6
   this.lane=Math.max(-1,Math.min(1,this.lane+(a==='left'?-1:1)))
   if(this.asking)this.select(this.lane+1)
  }
  if(a==='jump'&&this.y===0&&this.velocity===0){this.velocity=9.6;this.crouch=0;this.sound('jump')}
  if(a==='down'){this.velocity=-15;this.crouch=.42}
 }
 message(s:string,ok:boolean,kind:Reaction=ok?'cheer':'bump'){
  this.reaction=kind;this.reactionAt=this.time
  this.toast=s;this.remaining=1.8;this.positive=ok
  if(!ok){this.hearts--;this.combo=0;this.sound(kind==='oops'?'wrong':'hit')}
  else{this.sound('good')}
 }
 tick(dt:number){
  if(!this.hearts){if(this.ending)this.time+=dt;return}
  // Substeps keep collisions stable on slow devices.
  while(dt>0&&this.hearts>0){
   const step=Math.min(dt,1/100)
   this.advance(step);dt-=step
  }
 }
 advance(dt:number){
  const approaching=this.quiz.at-this.distance
  // A late voice command must be able to cross two lanes before scoring.
  const changing=this.voice&&this.asking&&Math.abs(this.lane-this.x)>.01
  // Keep the next row of pickups beyond the celebration and its landing.
  const pace=this.slow?.16+.84*Math.pow(this.age/1.10,16):1
  if(!changing||approaching>1)this.distance+=dt*this.speed*pace
  this.time+=dt;this.remaining-=dt;this.crouch-=dt
  const step=dt*this.laneSpeed
  this.x+=Math.max(-step,Math.min(step,this.lane-this.x))
  const airborne=this.y>0
  this.velocity-=23*dt;this.y+=this.velocity*dt
  if(this.y<=0){if(airborne)this.landedAt=this.time;this.y=0;this.velocity=0}
  for(const o of this.items){
   if(o.done)continue
   if(o.type==='coin'){
    if(touchingCoin(o,this.distance,this.x,this.y,this.crouch>0,this.time)){
     o.done=true;this.coins++;this.burst++;this.sound('coin')
    }else if(this.distance-o.at>12)o.done=true
    continue
   }
   if(this.distance<o.at)continue
   o.done=true
   if(Math.round(this.x)!==o.lane)continue
   if(o.type==='high'||this.y<1.0){
    this.hits++;this.message(o.type==='high'?'Смени дорожку!':'Прыгай выше!',false)
   }
  }
  const q=this.quiz
  if(this.distance>=q.at){
   const picked=Math.round(this.x)+1
   const given=q.choices[picked]
   if(given===q.word.ru){
    this.correct++;this.combo++;this.maxCombo=Math.max(this.maxCombo,this.combo)
    const points=100*Math.min(5,this.combo)
    this.bonus+=points
    this.message('Дұрыс!  +'+points,true)
   }else{
    this.mistakes.push({...q.word,given:this.options[picked]})
    this.message(q.word.kk+' — '+q.word.ru,false,'oops')
   }
   this.extend(q.at)
  }
 }
}
