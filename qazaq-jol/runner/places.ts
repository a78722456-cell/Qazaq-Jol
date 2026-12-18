import {Art,pi} from './shapes.ts'
import {tower,mosque} from './city.ts'

const ivory='#fff7df',gold='#ffbd55',red='#e36346',teal='#267f78',glass='#6bbfc2',ink='#285865'
function cableway(){
 const a=new Art()
 a.ball('#83b761',0,.09,0,2.83,1.11,2.79,0,15)
 a.cyl(ivory,0,3.43,0,.46,5.91,.238)
 for(const s of [-1,1])a.line(ivory,s*.96,.67,0,s*.19,4.95,0,.135)
 for(const y of [4.89,5.45,6.17]){
  a.cyl(ink,0,y,0,.69,.345,.702,16)
  a.cyl(red,0,y+.187,0,.75,.096,.756,16)
  a.cyl(ivory,0,y-.19,0,.725,.07,.725,16)
 }
 for(let j=0;j<11;j++)a.cyl(j%2?ivory:red,0,6.51+.327*j,0,.187-j*.013,.334,.175-j*.013)
 a.ball(red,0,10.04,0,.102)
 a.line(ink,-3.61,2.79,.81,3.13,4.977,.81,.033)
 for(const s of [-1,1]){
  const x=s*1.62,y=3.29+s*.526
  a.line(ink,x,y,.81,x,y+.646,.81,.041)
  a.box(red,x,y-.221,.81,1.05,.896,.744)
  a.box('#275266',x,y-.109,.81,1.065,.432,.756)
  a.box(ivory,x,y-.111,1.2,.041,.441,.036)
  a.box(ivory,x,y+.211,.81,1.099,.081,.794)
  a.box(gold,x,y-.501,1.194,.553,.055,.045)
 }
 return a.mesh()
}
function wheel(){
 const a=new Art()
 for(const s of [-1,1]){
  a.box(teal,s*1.834,.325,0,.851,.65,1.81)
  a.line(ivory,s*1.83,.44,.52,0,4.36,.52,.131)
  a.line(teal,s*1.83,.44,-.54,0,4.36,-.54,.133)
 }
 for(let j=0;j<14;j++){
  const t=j*pi/7,n=t+pi/7,x=Math.sin(t)*3.21,y=4.36+Math.cos(t)*3.21
  for(const s of [-1,1]){
   a.line(s<0?teal:ivory,x,y,s*.19,Math.sin(n)*3.21,4.36+Math.cos(n)*3.21,s*.19,.083)
   a.line(ivory,x,y,s*.19,0,4.36,s*.19,.041)
  }
  const c=[red,gold,teal,'#3f8db4'][j%4]
  a.box(c,x,y-.12,.135,.715,.711,.712)
  a.box(ink,x,y-.054,.135,.725,.355,.727)
  a.box(ivory,x,y-.061,.501,.048,.359,.05)
  a.box(c,x,y+.224,.136,.822,.133,.804)
 }
 a.cyl(red,0,4.36,0,.731,1.24,.731,22,0,pi/2)
 a.cyl(gold,0,4.36,.642,.511,.09,.511,22,0,pi/2)
 a.cyl(ivory,0,4.36,.712,.274,.09,.274,22,0,pi/2)
 return a.mesh()
}
function tent(){
 const a=new Art()
 a.cyl(ink,0,.689,0,3.37,1.38,3.43,32)
 for(let j=0;j<32;j++){
  const p=2*pi*j/32,x=Math.cos(p),z=Math.sin(p)
  a.line(ivory,3.36*x,.041,3.36*z,3.45*x,1.42,3.45*z,.075)
  a.line('#eff8ef',3.47*x,1.37,3.47*z,1.03,7.28,0,.042)
 }
 a.cyl(ivory,0,1.36,0,3.574,.19,3.574,32)
 const steps=24
 for(let k=0;k<steps;k++){
  const f=k/steps
  a.cyl(k%4===0?'#a6dada':glass,1.03*(f+.02),1.46+(k+.5)*5.82/steps,0,3.43*(1-f),5.84/steps,3.43*(1-f-1/steps)+.01,32)
 }
 a.cyl(ink,1.03,7.77,0,.107,1.63,.048)
 a.ball(gold,1.03,8.624,0,.108)
 a.box('#409fad',1.49,8.21,0,.932,.421,.03)
 a.ball(gold,1.49,8.21,.031,.107,.107,.026)
 return a.mesh()
}
function bridge(){
 const a=new Art()
 a.box('#62b6c4',0,-.106,0,11.5,.14,6.4)
 for(let j=0;j<12;j++)a.box('#b5e8d7',2.65*Math.sin(j*3.6),-.022,(j-5.5)*.52,1+j%4*.48,.016,.061)
 a.box('#60848b',0,1.506,0,10.8,.315,1.194)
 for(const s of [-1,1]){
  const x=s*2.83
  a.box(ink,x,.646,0,.69,1.29,1.72)
  a.line(ivory,x,1.12,-.718,x,6.46,0,.166)
  a.line(ivory,x,1.12,.718,x,6.46,0,.166)
  a.box(ivory,x,5.59,0,.442,.323,.654)
  a.ball(gold,x,6.51,0,.162)
  for(let j=-4;j<=4;j++)a.line('#fffff6',x,6.113,0,x+j*.596,1.67,.579,.033)
  a.box(ivory,0,2,s*.582,10.83,.073,.084)
  for(let i=0;i<28;i++)a.box(ivory,-5.29+i*.389,1.82,s*.582,.045,.363,.06)
 }
 return a.mesh()
}
export const places=[
 {name:'Атырау',sites:['Мост «10 лет Независимости»','Мечеть Имангали'],models:[bridge,mosque]},
 {name:'Астана',sites:['Хан Шатыр','Байтерек'],models:[tent,tower]},
 {name:'Алматы',sites:['Колесо обозрения','Телебашня Кок-Тобе'],models:[wheel,cableway]}
]
export function landmarks(city:number){
 return places[city].models.map(make=>make())
}

// Keep the monument and its plaza on the same street coordinates. A single
// copy passes the camera before the next loop, on the opposite side.
export function placeSight(mesh:ReturnType<typeof tower>,route:number,index:number,
 distance:number,active:boolean,aspect:number){
 const mobile=Math.max(0,Math.min(1,(1.04-aspect)*1.9))
 const cycle=active?Math.floor((distance+40)/72):0
 const side=(index===0?-1:1)*(cycle%2?-1:1)
 const bridge=route===0&&index===0
 const angle=-side*(bridge?.85:.54)
 const scale=(active?1-.16*mobile:1-.30*mobile)*(bridge?.85:route===1&&index===1?.845:route===2&&index===1?.865:1)
 // Find the real inner edge after rotation, including cables and dome overhang.
 const key=side>0?'rightExtent':'leftExtent'
 if(mesh.userData[key]===undefined){
  const p=mesh.geometry.getAttribute('position')
  let extent=0
  for(let j=0;j<p.count;j++){
   const localX=p.getX(j)*Math.cos(angle)+p.getZ(j)*Math.sin(angle)
   extent=Math.max(extent,-side*localX)
  }
  mesh.userData[key]=extent
 }
 const minGap=(active?5.12:4.28)+mesh.userData[key]*scale
 const gap=active?8.8-1.5*mobile:Math.min(9.35,Math.max(5.1,aspect*8.1))
 const center=Math.max(minGap,gap+(bridge?scale*.69:0))
 const z=distance-16-72*cycle
 mesh.visible=z<14&&z>=-56
 mesh.scale.setScalar(scale)
 mesh.position.set(side*center,0,active?z:z-4*mobile)
 mesh.rotation.y=angle
}
