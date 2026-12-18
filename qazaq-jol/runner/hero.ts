import {perform,type Motion} from './motion.ts'
import * as T from 'three'
import {Art,pi} from './shapes.ts'

export const skins=[
 {name:'Алатау',coat:'#219987',trim:'#fbd283',dark:'#126354',cost:0},
 {name:'Жалын',coat:'#d97046',trim:'#ffd792',dark:'#993e2d',cost:15},
 {name:'Ғарыш',coat:'#678ca3',trim:'#cfefbe',dark:'#385569',cost:40},
 {name:'Алтын',coat:'#f7b452',trim:'#fff5ce',dark:'#b46829',cost:80}
]
const fur='#f8f6e7',white='#ffffff',spot='#536f76',ink='#19383e',pants='#274c50'
export function leopard(index:number){
 const {coat,trim,dark}=skins[index]
 const root=new T.Group(), body=new T.Group()
 root.add(body)
 const ears:T.Mesh[]=[]
 const face=new Art(),look=new Art(),smile=new Art()
 face.ball(fur,0,0,0,.635,.54,.515,0,32)
 face.ball(white,0,-.165,.14,.604,.37,.44,0,24)
 for(const s of [-1,1]){
  const ear=new Art()
  ear.ball(ink,0,0,-.02,.21,.22,.135,s*-.35,18)
  ear.ball(fur,0,.016,.014,.187,.193,.13,s*-.35,18)
  ear.ball('#eca687',s*.005,.021,.076,.128,.128,.084,0,16)
  ear.ball(spot,s*.002,.013,-.115,.14,.15,.046)
  ear.ball(white,s*.005,.025,-.15,.075,.08,.02)
  const e=ear.mesh()
  e.position.set(s*.445,.365,0);ears.push(e)
  // Eyes and catchlights
  look.ball(ink,s*.249,.002,.481,.115,.146,.056,-s*.1,22,s*.37)
  look.ball('#369689',s*.244,-.013,.496,.093,.117,.052,-s*.1,20,s*.37)
  look.ball('#112d31',s*.236,.012,.508,.08,.101,.047,-s*.1,18,s*.37)
  look.ball(white,s*.234-.025,.057,.551,.033,.038,.019)
  look.ball(white,s*.24+.031,-.037,.55,.014)
  face.ball(ink,s*.252,.192,.44,.098,.026,.022,s*.27,12,s*.4)
  face.ball('#efb595',s*.384,-.15,.475,.078,.032,.015,s*.06,12,s*.68)
  face.ball(white,s*.085,-.163,.549,.146,.099,.065,0,18)
  for(let j=0;j<3;j++)face.ball(spot,s*(.118+.041*j),-.15-(j%2)*.032,.614-j*.009,.011)
  for(const [x,y,z,r] of [[.45,.11,.347,.065],[.514,.013,.305,.045],[.399,.275,.299,.053],[.164,.366,.355,.065],[.51,-.23,.35,.044],[.566,-.121,.299,.057]])
   face.ball(spot,s*x,y,z,r*.74,r,.025,s*.37,10,s*.83)
  for(const [x,y,r] of [[.44,.19,.075],[.52,.018,.058],[.32,-.15,.064],[.15,.28,.069],[.29,.032,.04],[.13,-.03,.063]]){
   const z=-.512*Math.sqrt(1-(x/.635)**2-(y/.54)**2)
   face.ball(spot,s*x,y,z,r,r*.94,.032,s*.34,10,-s*x*2)
  }
 }
 face.ball(spot,0,.291,.43,.054,.068,.023)
 face.ball(spot,0,.431,.303,.039,.048,.028)
 smile.ball('#3b1b39',0,0,.548,.132,.101,.04,0,18)
 smile.ball('#df7567',0,-.048,.57,.083,.044,.021)
 face.ball(ink,0,-.116,.607,.078,.052,.044,0,18)
 face.ball('#e9967d',0,-.098,.636,.049,.022,.015)
 const head=face.mesh(),eyes=look.mesh(),mouth=smile.mesh()
 head.add(eyes,mouth)
 head.add(...ears);mouth.position.y=-.253
 head.position.y=1.599
 body.add(head)
 const chest=new Art()
 chest.ball(pants,0,.652,0,.31,.19,.242)
 chest.ball(coat,0,.928,0,.365,.403,.286,0,20)
 chest.cyl(dark,0,.699,0,.322,.096,.342,18)
 chest.cyl(trim,0,.739,0,.343,.026,.346,18)
 chest.ball(dark,0,1.115,-.145,.401,.224,.266,0,18)
 chest.ball(coat,0,1.16,-.167,.414,.18,.274,0,18)
 chest.cyl(trim,0,1.156,0,.38,.078,.368,24)
 chest.cyl(coat,0,1.21,0,.386,.109,.34,24)
 for(const s of [-1,1]){
  chest.line(white,s*.082,1.15,.299,s*.105,.924,.293,.016)
  chest.ball(trim,s*.105,.921,.294,.028,.043,.026)
  chest.box(trim,s*.074,.884,-.295,.05,.205,.03,s*.77)
  chest.box(trim,s*.074,.748,-.282,.05,.205,.03,-s*.77)
 }
 chest.box(trim,0,.813,-.313,.085,.085,.027,.785)
 body.add(chest.mesh())
 const legs:T.Mesh[]=[],arms:T.Mesh[]=[]
 for(const s of [-1,1]){
  const l=new Art(),a=new Art()
  l.ball(pants,0,-.224,0,.152,.307,.163)
  l.cyl(ink,0,-.393,0,.129,.107,.144)
  l.ball(white,0,-.502,.061,.178,.135,.264,0,16)
  l.ball(coat,0,-.48,.05,.18,.119,.236)
  l.ball(white,0,-.505,.19,.158,.088,.156)
  l.ball(dark,0,-.583,.068,.18,.056,.269)
  for(let j=0;j<3;j++)l.box(trim,0,-.635,.19-j*.105,.21,.017,.04)
  l.cyl(trim,0,-.414,0,.15,.051)
  const leg=l.mesh()
  leg.position.set(s*.18,.638,0)
  legs.push(leg);body.add(leg)
  a.ball(coat,0,-.186,0,.147,.263,.153)
  a.cyl(dark,0,-.349,0,.137,.12,.139)
  a.cyl(trim,0,-.331,0,.143,.044)
  a.ball(white,0,-.469,.033,.142,.146,.144)
  a.ball(fur,-s*.108,-.429,.09,.073)
  const arm=a.mesh()
  arm.position.set(s*.315,1.063,0)
  arms.push(arm);body.add(arm)
 }
 const tailArt=new Art()
 for(let j=0;j<=19;j++){
  const x=.05*j,y=-.44*Math.sin(j*.196),z=-.13-j*.031
  tailArt.ball(j>16||j%5<2?spot:fur,x,y,z,.092+j*.001)
 }
 const tail=tailArt.mesh()
 tail.position.y=.65;body.add(tail)
 const pose=(t:number,running:boolean,air:boolean,duck:boolean,m?:Motion)=>{
  const sway=Math.sin(t*2.5), stride=running?Math.sin(t*14):.81+sway*.08
  body.position.y=running?.09*Math.abs(stride):.102+sway*.035
  head.rotation.set(running?-.08:.027,.08*sway,running?stride*.065:.115+.035*sway)
  body.rotation.set(running?-.16:.035,running?stride*.108:-.22,running?0:-.07)
  body.scale.y=duck?.52:1
  for(let i=0;i<2;i++){
   const s=i?1:-1
   legs[i].rotation.x=air?s*1.06:s*stride*1.09
   legs[i].rotation.z=s*(air?.42:.085)
   arms[i].rotation.x=air?-.32:-s*stride*1.23-.32
   arms[i].rotation.z=s*(air?1.46:running?.38:.73+.13*sway)
  }
  tail.rotation.y=.22+.32*sway;tail.rotation.z=.16*sway
  perform({head,body,arms,legs,ears,mouth,eyes,tail},t,running,air,duck,m)
 }
 return {root,pose,eyes,mouth,body,arms,ears}
}

// Young saiga. Pivot each limb at the shoulder or hip, ears at the skull.
export function saiga(index:number){
 const {coat,trim,dark}=skins[index]
 const root=new T.Group(),body=new T.Group()
 root.add(body)
 const honey='#f4b96e',tan='#df9650',cream='#fff0c9',hoof='#51332e',eye='#33211f'
 const face=new Art(),look=new Art(),smile=new Art()
 face.ball(honey,0,0,0,.544,.53,.477,0,32)
 face.ball(cream,0,-.196,.113,.5,.325,.397,0,28)
 face.ball(cream,0,.284,.36,.08,.202,.062,0,18)
 face.ball(honey,-.048,.493,-.018,.081,.137,.115,.71,14)
 face.ball(tan,.053,.491,-.052,.066,.124,.101,-.49)
 for(const s of [-1,1]){
  face.ball(cream,s*.245,.031,.403,.156,.182,.063,-s*.21,20,s*.55)
  look.ball(eye,s*.236,.009,.446,.097,.133,.062,-s*.08,22,s*.45)
  look.ball('#955531',s*.236,-.025,.47,.076,.096,.04,0,16,s*.45)
  look.ball('#271b1b',s*.234,.019,.48,.076,.098,.042,0,18,s*.4)
  look.ball(white,s*.231-.027,.061,.519,.03,.036,.017)
  look.ball(white,s*.23+.017,-.027,.521,.012)
  face.ball('#95562a',s*.233,.231,.373,.082,.022,.021,-s*.15,12,s*.47)
  face.ball('#ef9470',s*.351,-.141,.407,.074,.033,.019,-s*.01,12,s*.65)
  for(let j=0;j<3;j++)face.ball(cream,s*(.418+.032*j),.122-.081*j,.282-.041*j,.02,.026,.016,0,9,s*.8)
 }
 face.ball(cream,0,-.249,.426,.297,.222,.182,0,24)
 smile.ball(hoof,0,0,.589,.099,.066,.025,0,16)
 smile.ball('#ec8473',0,-.032,.602,.056,.029,.013)
 face.ball(honey,0,-.088,.482,.148,.269,.154,0,24)
 face.ball('#eeb27a',0,-.204,.613,.229,.144,.142,0,26)
 for(const s of [-1,1]){
  face.ball('#8f4a2e',s*.105,-.202,.731,.039,.051,.011,s*-.44,14,s*.37)
  face.ball('#512923',s*.104,-.211,.739,.027,.038,.008,s*-.44,12,s*.37)
 }
 const head=face.mesh(),eyes=look.mesh(),mouth=smile.mesh()
 head.add(eyes,mouth)
 mouth.position.y=-.333
 head.position.y=1.526;body.add(head)
 const ears:T.Mesh[]=[],legs:T.Mesh[]=[],arms:T.Mesh[]=[]
 const core=new Art()
 core.ball(honey,0,.804,0,.325,.435,.256,0,24)
 core.ball(cream,0,.813,.172,.255,.351,.117,0,20)
 core.cyl(coat,0,1.081,0,.321,.128,.268,20)
 core.cyl(dark,0,1.034,0,.333,.043,.328,20)
 core.box(coat,0,.97,.315,.146,.146,.04,pi/4)
 core.box(trim,0,.97,.341,.066,.066,.022,pi/4)
 core.ball(cream,0,.486,-.268,.091,.125,.112)
 for(const s of [-1,1]){
  core.line(dark,s*.26,.706,.126,s*.227,1.11,.197,.048)
  core.line(coat,s*.258,.708,.145,s*.214,1.111,.216,.039)
  core.box(trim,s*.24,.804,.207,.073,.058,.042)
  const ear=new Art()
  ear.ball(honey,0,.19,0,.151,.285,.092,0,18)
  ear.cyl(hoof,0,.414,0,.122,.223,.009,16)
  ear.ball('#f69d75',0,.174,.046,.094,.197,.061,0,16)
  ear.ball(cream,0,.087,.076,.068,.116,.042)
  const e=ear.mesh()
  e.position.set(.36*s,.245,-.066);head.add(e);ears.push(e)
  const leg=new Art()
  leg.ball(tan,0,-.176,0,.117,.24,.121)
  leg.cyl(honey,0,-.344,0,.083,.242,.105)
  leg.cyl(cream,0,-.416,0,.097,.105,.092)
  leg.ball(hoof,0,-.513,.047,.122,.108,.152,0,16)
  leg.ball('#342422',0,-.567,.05,.119,.055,.155)
  const l=leg.mesh();l.position.set(s*.15,.615,0);body.add(l);legs.push(l)
  const arm=new Art()
  arm.ball(honey,0,-.175,0,.11,.233,.115)
  arm.cyl(cream,0,-.348,0,.083,.099,.091)
  arm.ball(hoof,0,-.427,.036,.101,.103,.118)
  const a=arm.mesh();a.position.set(s*.28,.947,0);body.add(a);arms.push(a)
 }
 body.add(core.mesh())
 const bag=new Art()
 bag.box(dark,0,.006,0,.632,.51,.297)
 bag.ball(coat,0,-.18,0,.363,.146,.211,0,20)
 bag.ball(coat,0,.18,0,.38,.157,.228,0,20)
 for(const s of [-1,1]){
  bag.cyl(coat,s*.293,.005,0,.096,.425,.096,12)
  bag.cyl(dark,s*.358,-.108,0,.107,.19)
  bag.cyl(trim,s*.358,-.038,0,.108,.026)
 }
 bag.box(coat,0,-.09,-.146,.55,.305,.103)
 bag.box(dark,0,.122,-.161,.616,.206,.128)
 bag.box(coat,0,.157,-.182,.615,.178,.112)
 bag.box(trim,0,.029,-.251,.127,.15,.036)
 bag.box('#fff1b2',0,.043,-.273,.078,.06,.015)
 bag.box(dark,0,-.147,-.207,.379,.018,.024)
 bag.box(trim,.121,-.171,-.227,.03,.062,.022)
 const pack=bag.mesh();pack.position.set(0,.842,-.321);body.add(pack)
 function pose(t:number,running:boolean,air:boolean,duck:boolean,m?:Motion){
  const sway=Math.sin(t*2.8),stride=running?Math.sin(t*14):.74+sway*.085
  body.position.y=running?.089*Math.abs(stride):.067+sway*.031
  body.rotation.set(running?-.164:.007,running?stride*.115:-.33,running?0:-.052)
  body.scale.y=duck?.52:1
  head.rotation.set(running?-.11:.016,running?.055*stride:.167+sway*.082,running?.054*stride:.07+.044*sway)
  pack.position.y=.835+.036*Math.cos(running?t*28:t*2.8)
  pack.rotation.z=stride*.093
  for(let i=0;i<2;i++){
   const s=i?1:-1
   ears[i].rotation.z=-s*(.81+(air?.36:.067*Math.sin((running?14:3)*t+i)))
   legs[i].rotation.x=s*(air?1.08:stride*.994)
   legs[i].rotation.z=s*(air?.4:.109)
   arms[i].rotation.z=s*(air?1.46:running?.41:.68)
   arms[i].rotation.x=air?-.51:-s*stride*1.19-.33
  }
  perform({head,body,arms,legs,ears,mouth,eyes,pack},t,running,air,duck,m)
 }
 return {root,pose,eyes,mouth,body,arms,ears}
}
