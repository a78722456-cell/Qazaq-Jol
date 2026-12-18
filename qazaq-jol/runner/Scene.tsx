import * as T from 'three'
import {Canvas,useFrame} from '@react-three/fiber'
import {useEffect,useMemo,useRef} from 'react'
import {Art} from './shapes'
import {renderer,resolution} from './renderer'
import {block,coin,obstacle,portals,road} from './city'
import {landmarks,placeSight} from './places'
import {leopard,saiga} from './hero'
import {coinHeight,laneWidth,type Run} from './run'

function build(route:number){
 const root=new T.Group()
 function mount<T extends THREEObject>(obj:T){root.add(obj);return obj}
 const pavement=road()
 const roads=Array.from({length:7},()=>mount(pavement.clone()))
 const city=Array.from({length:9},(_,i)=>mount(block(i)))
 const sights=landmarks(route).map(m=>mount(m))
 const gates=mount(portals())
 const templates={coin:coin(),low:obstacle(false),high:obstacle(true)}
 const pickups=Array.from({length:26},()=>mount(templates.coin.clone()))
 const art=new Art()
 art.ball('#b7a57d',0,.019,0,.693,.011,.392,0,24)
 art.ball('#d0bb91',0,.015,0,.856,.011,.521,0,24)
 const shadow=mount(art.mesh())
 const stars=Array.from({length:20},(_,i)=>{
  const a=new Art()
  a.box(['#ffe094','#eba750','#fffef3','#82c491'][i%4],0,0,0,.073,.101,.057)
  return mount(a.mesh())
 })
 const accents=Array.from({length:12},(_,i)=>{
  const a=new Art()
  if(i<8){
   // Four-point glints orbit the jump. They are separate from the pickup particles.
   const c=i%2?'#fbbe43':'#fff8bf'
   a.ball(c,0,0,0,.044,.19,.042,0,8)
   a.ball(c,0,0,0,.153,.049,.042,0,8)
   a.ball('#fffef0',0,0,.028,.054)
  }else{
   a.box('#e15949',0,0,0,.087,.37,.072,.78)
   a.box('#e15949',0,0,0,.087,.37,.072,-.78)
  }
  return mount(a.mesh())
 })
 return {root,roads,city,sights,gates,templates,pickups,shadow,stars,accents}
}
type THREEObject=T.Object3D
type Props={route:number,mascot:number,run:Run,active:boolean,playing:boolean,skin:number,onFrame:()=>void,labels:React.RefObject<HTMLDivElement|null>}
function World({route,mascot,run:r,active,playing,skin,onFrame,labels}:Props){
 const world=useMemo(()=>build(route),[route])
 const hero=useMemo(()=>mascot===1?leopard(skin):saiga(skin),[skin,mascot])
 const burst=useRef({id:0,start:-10,x:0,y:0})
 const elapsed=useRef(0)
 useEffect(()=>()=>{hero.root.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose()})},[hero])
 useEffect(()=>()=>{world.root.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose()});Object.values(world.templates).forEach(o=>o.geometry.dispose())},[world])
 useFrame(({gl,camera,size},dt)=>{
  resolution(gl,active,size.width,size.height)
  const cam=camera as T.PerspectiveCamera,aspect=size.width/size.height
  if(playing){r.tick(Math.min(.14,dt));onFrame()}
  const t=active?r.time:elapsed.current+=Math.min(dt,.08)
  const d=active?r.distance:0, mobile=Math.max(0,Math.min(1,(1.04-aspect)*1.9))
  const zoom=active?Math.max(1,.79/aspect):1
  cam.fov=active?57:52
  cam.position.set(active?r.x*.38:.052*Math.sin(t*.85),active?4.45*zoom:1.87,active?8.12*zoom:6.25+.061*Math.sin(t*.91))
  cam.rotation.x=active?-.211:-.043
  cam.updateProjectionMatrix();cam.updateMatrixWorld()
  const {roads,city,sights,templates,pickups,shadow,gates,stars}=world
  roads.forEach((m,i)=>m.position.z=12-12*i+d%12)
  city.forEach((m,i)=>{
   m.position.z=8-i*8+d-72*Math.floor((d+8-i*8+54)/72)
   m.visible=m.position.z>-46
  })
  sights.forEach((m,i)=>placeSight(m,route,i,d,active,aspect))
  const q=r.quiz,rel=q.at-d
  gates.visible=active&&rel<48
  gates.position.z=-rel
  if(labels.current&&active){
   const node=labels.current
   const point=new T.Vector3(2.5+cam.position.x,3.15,-rel).project(cam)
   const center=new T.Vector3(0,3.15,-rel).project(cam)
   node.style.top=((1-point.y)*50)+'%'
   const width=Math.min(size.width*.975,Math.max(Math.min(size.width*.975,370),point.x*size.width*1.5))
   node.style.width=width+'px'
   node.style.left=(size.width+Math.sign(center.x)*Math.min(size.width-width,Math.abs(center.x)*size.width))*.5+'px'
  }
  hero.root.rotation.y=active?Math.PI+(r.lane-r.x)*.298:0
  hero.root.position.set(active?2.5*r.x:0,active?r.y:0,0)
  hero.root.scale.setScalar(active?1.045:1)
  hero.root.visible=true
  shadow.position.x=hero.root.position.x
  shadow.scale.setScalar(active?1-r.y*.18:1)
  hero.pose(t,active&&r.speed>.1,r.y>.01&&active,r.crouch>0&&active,active?{
   reaction:r.reaction,age:r.age,combo:r.combo,landed:r.time-r.landedAt,waiting:r.waiting,turn:r.lane-r.x,velocity:r.velocity
  }:undefined)
  const cheer=r.reaction==='cheer'
  const phase=(r.age-.08)/1.04
  if(active&&cheer&&phase>0&&phase<1)shadow.scale.multiplyScalar(1-.22*Math.sin(phase*Math.PI))
  world.accents.forEach((m,i)=>{
   m.visible=active&&phase>0&&phase<1&&(cheer?i<8:i>=8)
   if(!m.visible)return
   const a=cheer?i*Math.PI/4+phase*2:(i-8)*.94+.18
   const radius=cheer?.68+.86*phase:1+.15*Math.sin(phase*13)
   m.position.set(hero.root.position.x+Math.cos(a)*radius,r.y+(cheer?1.91+Math.sin(a)*radius+phase*.85:1.89+Math.sin(a)*.8),.36+.17*Math.sin(2*a))
   m.rotation.z=cheer?phase*4+i:.32*Math.sin(phase*16)
   m.scale.setScalar(Math.sin(phase*Math.PI)**.62*(cheer?1.4:1.05))
  })
  pickups.forEach((mesh,i)=>{
   const item=active?r.items[i]:null
   mesh.visible=active?!!item&&!item.done&&item.at-d<49:i<12
   if(!mesh.visible)return
   const type=item?.type??'coin'
   mesh.geometry=templates[type].geometry
   const index=i>>1,side=i%2?-1:1
   if(item)mesh.position.set(laneWidth*item.lane,type==='coin'?coinHeight(item.at,t):0,d-item.at)
   else mesh.position.set(side*(2.52-1.46*mobile),.76+Math.sin(index*.64)*.34,-index*2.33+.33)
   mesh.rotation.y=type==='coin'?active?t*3.5+i*.25:side*(.44+.35*Math.sin(t*1.8+index)):0
   if(!item)mesh.position.y+=.075*Math.cos(t*2.6+index)
  })
  if(burst.current.id!==r.burst)burst.current={id:r.burst,start:r.burst?t:-10,x:r.x*2.5,y:r.y+.97}
  const b=burst.current,f=(t-b.start)*1.89
  stars.forEach((m,i)=>{
   m.visible=active&&f>=0&&f<1
   if(!m.visible)return
   m.position.set(b.x+Math.cos(i*2.4)*f*1.5,b.y+Math.sin(i*2.4)*f*1.23+f*1.37-f*f,b.y*.13+f)
   m.rotation.z=i+t*7;m.scale.setScalar(1.3-f)
  })
 })
 return <><fog attach="fog" args={[new T.Color(.756,.890,.796),14,67]}/><primitive object={world.root}/><primitive object={hero.root}/></>
}
export default function Scene(props:Props&{suspended?:boolean}){
 return <Canvas frameloop={(props.active&&!props.playing)||props.suspended?'demand':'always'} gl={renderer} dpr={[1,1.65]} linear flat camera={{near:.1,far:100}}><World {...props}/></Canvas>
}
