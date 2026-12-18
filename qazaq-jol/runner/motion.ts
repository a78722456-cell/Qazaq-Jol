import type {Object3D} from 'three'
import type {Reaction} from './run.ts'
type Joints={body:Object3D,head:Object3D,arms:Object3D[],legs:Object3D[],ears:Object3D[],eyes:Object3D,mouth:Object3D,tail?:Object3D,pack?:Object3D}
export type Motion={age:number,reaction:Reaction,turn:number,landed:number,velocity:number,combo:number,waiting:boolean}
const ramp=(x:number)=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}
function pulse(x:number,up:number,down:number,end:number){
 return ramp(x/up)*(1-ramp((x-down)/(end-down)))
}
const mix=(a:number,b:number,w:number)=>a+(b-a)*w
// The base gait is rebuilt on every frame. Layer gestures in joint space, never in screen space.
export function perform(j:Joints,t:number,running:boolean,air:boolean,duck:boolean,m?:Motion){
 const {head,body,arms,legs,ears,eyes,mouth,tail,pack}=j
 const waiting=m?.waiting
 const blink=Math.max(0,1-Math.abs((t+.34)%3.57-1.85)/.09)
 const wave=!m?pulse((t+.15)%5.8,.4,1.48,1.85):0
 const age=m?.age??12
 const yes=m?.reaction==='cheer'?pulse(age,.22,.8,1.08):0
 const no=m?.reaction==='oops'?pulse(age,.17,.83,1.09):0
 const hit=m?.reaction==='bump'?pulse(age,.09,.19,.58):0
 const joy=!!m&&m.combo%2===0
 const twist=yes?(ramp((age-.06)/.32)+ramp((age-.67)/.36))*Math.PI*(joy?-1:1):0
 const push=Math.min(1,Math.max(0,(age-.115)/.78))
 const bounce=yes?4*push*(1-push):0
 const squash=yes?pulse(age,.07,.10,.22)+pulse(age-.86,.064,.09,.22):0
 const step=m&&!air?pulse(m.landed,.04,.06,.22):0
 const lean=Math.max(-1,Math.min(1,m?.turn??0))
 const shake=Math.sin(age*19)
 const watch=waiting?.5-.5*Math.cos(t*2.2):0
 const stand=waiting&&!running
 const flight=air?Math.max(-1,Math.min(1,(m?.velocity??0)/9.6)):0
 const relax=stand?1:0
 body.rotation.order='YXZ'
 body.rotation.y+=twist+.17*wave+shake*no*.25
 body.rotation.z+=lean*.21+yes*(joy?.17:-.13)+.20*no*shake+.32*hit-.08*wave
 body.rotation.x+=.15*yes+.50*no-.23*hit+.24*step-.17*flight
 body.scale.y*=1-.17*squash-.12*step-.16*no-.16*hit+.05*yes
 body.position.y+=bounce*(joy?.95:.76)+.12*hit
 head.rotation.x+=.33*no+.34*hit-.17*yes+.13*step-.19*watch+.085*wave*Math.sin(t*10)
 head.rotation.y+=.49*shake*no-.27*lean+(stand?.46*Math.sin(t*1.65):0)
 head.rotation.z+=.13*lean+.2*wave+.17*watch-.34*shake*no
 eyes.scale.y=Math.max(.065,1-.935*blink-.52*hit-.35*no)
 mouth.scale.y=1+.34*yes+.09*wave-.85*no
 mouth.scale.x=1+.14*yes-.3*no
 for(let i=0;i<2;i++){
  const s=i?1:-1
  const leg=legs[i],arm=arms[i],ear=ears[i]
  const hello=i?wave:0
  const lift=i||joy?yes:yes*.48
  const flop=no*.65+hit*.39+.12*step-.22*yes+.22*watch+.11*Math.sin(t*6+i*3)
  if(tail)ear.rotation.z=-s*flop
  else ear.rotation.z-=s*flop
  ear.rotation.x=-.36*no+.19*yes+.21*flight
  leg.rotation.x=mix(leg.rotation.x,s*.07,relax)
  leg.rotation.x=mix(leg.rotation.x,s*(joy?.65:.95),yes)
  leg.rotation.x+=flight*.28+s*hit*.64
  leg.rotation.z+=s*(bounce*.39+hit*.28)+lean*.10
  arm.rotation.x=mix(arm.rotation.x,-.21,relax)
  arm.rotation.x=mix(arm.rotation.x,-.14,Math.max(hello,yes))
  arm.rotation.x=mix(arm.rotation.x,-1.22,no)
  arm.rotation.z=mix(arm.rotation.z,s*(.34+watch*.22),relax)
  arm.rotation.z=mix(arm.rotation.z,2.11+.37*Math.sin(t*14),hello)
  arm.rotation.z=mix(arm.rotation.z,s*(joy?2.21:2.35+.16*Math.sin(age*17)),lift)
  arm.rotation.z=mix(arm.rotation.z,s*(1.42+.28*shake*s),no)
  arm.rotation.z+=s*(hit*.75+.25*flight)+lean*.45
 }
 if(tail){
  tail.rotation.z+=wave*.4+yes*.87-no*.48+lean*.3
  tail.rotation.y+=.27*Math.cos(t*7)+hit*.63
 }
 if(pack){
  pack.rotation.x=.14*flight-.28*step+.21*no
  pack.rotation.z+=.25*lean+.16*shake*no
  pack.position.y+=.055*bounce-.048*step
 }
}
