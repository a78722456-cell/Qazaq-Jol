import {Art,pi} from './shapes.ts'
const cream='#fff7df',gold='#f4b554',jade='#48998b',blue='#507d85',iron='#2b5355'
const sides=[-1,1]
export function road(){
 const a=new Art()
 for(let j=0;j<12;j++){
  const z=-j-.5
  a.box(j%2?'#efdfbd':'#eedebb',0,-.102,z,7.8,.2,1.006)
  for(const s of sides){
   a.box('#a0c78a',s*13.1,-.22,z,12,.2,1.005)
   a.box('#fff7dd',3.71*s,.006,z,.075,.01,1)
   if(j%3===0)a.box('#bca986',1.25*s,.008,z,.105,.009,1.48)
   a.box(j%2?'#c6ad7e':'#f7e5bd',4*s,.104,z,.28,.21,.985)
   a.box(j%2?'#a7ce93':'#abcf98',6.1*s,.085,z,4,.163,1)
   a.box('#93b381',5.7*s,.17,z,.046,.01,1)
   a.box('#e3c895',3.82*s,.01,z,.075,.013,1)
  }
 }
 return a.mesh()
}
function tree(a:Art,x:number,z:number,h:number,i:number){
 a.cyl('#896344',x,h*.39,z,.141,h*.7,.085,8)
 a.cyl('#a77a4c',x,.269,z,.24,.21,.176,9)
 a.line('#805a40',x,1.16,z,x+.41,h*.76,z,.086)
 const colors=i%3===1?['#518344','#80b551','#abcd6a']:['#41764d','#75a957','#9ac95c']
 for(const [dx,dy,dz,r,k] of [[0,-.23,0,.83,0],[.37,.08,.15,.73,1],[-.25,.21,.12,.83,1],[0,.67,0,.74,2],[-.46,.19,.45,.47,2]])
  a.ball(colors[k],x+dx,h+dy,z+dz,r,r*1.12,r,0,8)
 a.ball('#88aa72',x,.177,z,.78,.009,.65)
}
function flag(a:Art,s:number,z:number){
 const x=4.52*s
 a.cyl(iron,x,2.11,z,.042,3.91,.032)
 a.cyl(iron,x,.5,z,.103,.66,.084)
 a.ball(gold,x,4.12,z,.094)
 const X=x-s*.55
 a.box('#50b6bf',X,3.51,z,1.1,1.04,.041)
 a.box(gold,x-s*.121,3.51,z+.03,.035,1,.02)
 a.cyl('#ffda80',X,3.59,z+.04,.155,.015,.155,20,0,pi/2)
 for(let j=0;j<16;j++){
  const v=j*pi/8
  a.box('#ffda80',X+Math.sin(v)*.2,3.59+Math.cos(v)*.2,z+.04,.02,.058,.018,-v)
 }
 for(const sign of sides)a.box('#fcd274',X+sign*.134,3.292,z+.04,.31,.047,.02,sign*.4)
}
function lamp(a:Art,s:number,z:number){
 const x=s*4.39
 a.cyl(iron,x,1.57,z,.066,2.96,.039,8)
 a.cyl(iron,x,.49,z,.144,.63,.097,8)
 a.cyl(gold,x,.772,z,.113,.071)
 a.cyl(iron,x,2.99,z,.064,.19,.253,6)
 a.cyl('#fff3be',x,3.257,z,.168,.392,.248,6)
 a.cyl(iron,x,3.54,z,.321,.202,.067,6)
 a.ball(gold,x,3.681,z,.06)
}
function building(a:Art,s:number,z:number,i:number){
 const wall=['#ecc697','#e1aa87','#8bc9b1','#efd69a','#ecbba0'][(i+5+s)%5]
 const h=5.36+(i%3)*1.27,x=s*9.88
 a.box(wall,x,h*.5,z,5,h,7.9)
 for(const y of [.32,2.65,h-.33,h]){
  a.box(cream,x,y,z,5.39,.19,8.1)
  a.box('#bc9061',x,y-.151,z,5.16,.12,8.04)
 }
 a.box(jade,x,h+.203,z,5.16,.343,7.92)
 for(let j=-1;j<=1;j++){
  const Z=z+j*2.4
  a.box(cream,7.21*s,1.425,Z,.362,2.31,1.91)
  a.box(blue,7.161*s,1.373,Z,.314,2.16,1.58)
  a.box('#76b6b5',7*s,1.69,Z,.07,1.41,1.38)
  a.box(cream,6.941*s,1.35,Z,.09,2.1,.075)
  for(let k=0;k<5;k++)
   a.box(k%2?cream:i%2?'#d87e5a':jade,6.72*s,2.382,Z+(k-2)*.411,1.14,.193,.417,s*.253)
  for(let y=3.75;y<h-.59;y+=1.55){
   a.box(cream,s*7.31,y,Z,.35,1.29,1.33)
   a.box(blue,s*7.124,y,Z,.09,1.115,1.08)
   a.box('#89babc',s*7.07,y-.108,Z,.045,.836,.941)
   a.box(cream,s*7.037,y,Z,.06,1.101,.081)
   a.box(cream,s*7.14,y-.68,Z,.577,.147,1.603)
   a.box(cream,x+s*j*1.45,y,z+3.96,1.09,1.26,.16)
   a.box(blue,x+s*j*1.45,y,z+4.06,.91,1.06,.06)
  }
 }
 for(const k of sides)a.box(cream,7.29*s,h*.5,z+k*3.79,.59,h,.34)
}
export function mosque(){
 const a=new Art(),x=0,z=0
 a.box('#fcf1d3',x,2.21,z,6.6,4.42,5)
 for(let j=-2;j<=2;j++){
  a.box(blue,x+1.18*j,2.19,z+2.52,.798,2.544,.18)
  a.ball(jade,x+1.18*j,3.429,z+2.52,.4,.482,.106)
 }
 a.box(cream,x,4.47,z,6.82,.245,5.36)
 for(const j of [-1,0,1]){
  const X=x+j*2.96,r=j?.49:1.94,h=j?6.28:4.83
  a.cyl(cream,X,h*.5,z+Math.abs(j)*1.99,r*.84,h,r*.84,16)
  const Z=z+Math.abs(j)*1.99
  a.cyl(gold,X,h,Z,r*.96,.178,r,24)
  a.ball('#2b88ac',X,h+r*.19,Z,r,r*.951,r,0,24)
  a.cyl('#24729e',X,h+r*.944,Z,r*.65,r*.799,.03,24)
  for(let k=0;k<16;k++){
   let v=k*pi/8
   a.line('#9ecfdb',X+Math.sin(v)*r,h+r*.175,Z+Math.cos(v)*r,X+Math.sin(v)*r*.71,h+r*.87,Z+Math.cos(v)*r*.71,.023)
  }
  a.cyl(gold,X,h+r*1.37,Z,.059,.89,.029)
  a.ball(gold,X,h+r*1.37+.407,Z,.119)
 }
 return a.mesh()
}
export function tower(){
 const a=new Art()
 a.cyl(cream,0,1.53,0,1.16,3.06,.588,20)
 a.cyl('#8cbbc1',0,4.84,0,.454,6.48,.418)
 for(let j=0;j<16;j++){
  const p=j*pi/8
  const rib=(r:number,y:number,R:number,Y:number,o=0)=>a.line(cream,Math.cos(p)*r,y,Math.sin(p)*r,Math.cos(p+o)*R,Y,Math.sin(p+o)*R,.051)
  rib(1.31,0,.66,4.72)
  rib(.66,4.72,1.98,8.57,.43)
  rib(.66,4.72,1.98,8.57,-.43)
  rib(1.45,6.99,1.98,8.57)
 }
 for(const [r,y] of [[.79,4.7],[1.05,5.51],[1.39,6.47],[1.82,7.55]])a.cyl(cream,0,y,0,r,.109,r,24)
 a.ball('#f3b55a',0,8.719,0,1.705,1.705,1.705,0,32)
 a.ball('#ffedac',-.68,9.36,1.391,.393,.226,.157,.561)
 a.ball('#fff9da',-1.047,8.902,1.337,.119)
 return a.mesh()
}
export function block(i:number){
 const a=new Art()
 for(const s of sides){
  const plaza=i===2||i===3
  if(!plaza)building(a,s,-4,i)
  if(i===1)flag(a,s,-.64)
  else if(i%2===0&&!plaza)lamp(a,s,-2)
  if(!plaza)tree(a,5.56*s,-4,i===1||i===5?1.7:2.52+(i%3)*.39,i+s)
  if(plaza)continue
  for(let j=0;j<5;j++)a.ball(j%2?'#8ebd57':'#5c9650',6.217*s,.43,-1.14*j,.631,.533,.72,0,7)
  a.box('#dabd8b',6.24*s,.308,-2.2,1.15,.37,5.43)
  for(let j=0;j<10;j++)a.ball(j%2?'#d88157':'#ffcb73',5.87*s,.839,-.49*j,.129,.14,.131,0,6)
 }
 return a.mesh()
}
export function coin(){
 const a=new Art()
 a.cyl('#cd792d',0,0,0,.33,.124,.33,24,0,pi/2)
 for(const s of sides){
  a.cyl('#fbd276',0,0,s*.067,.32,.023,.32,24,0,pi/2)
  a.cyl('#ed9e3b',0,0,s*.087,.254,.019,.254,24,0,pi/2)
  for(let j=0;j<5;j++){
   let v=j*pi*.4
   a.ball('#fff2c0',.087*Math.sin(v),.087*Math.cos(v),s*.103,.053,.119,.014,-v,7)
  }
 }
 return a.mesh()
}
export function obstacle(tall:boolean){
 const a=new Art()
 for(const s of sides){
  a.box(iron,s*.823,.47,0,.153,.94,.209)
  a.box(iron,s*.823,.074,0,.369,.145,.65)
 }
 for(let j=0;j<(tall?3:1);j++){
  const y=.635+.773*j
  a.box('#c95b42',0,y,0,2.13,.772,.276)
  a.box('#efa15a',0,y+.352,0,2.169,.092,.32)
  for(let k=-2;k<=2;k++)a.box(cream,k*.395,y,.153,.203,.663,.038,-.442)
 }
 return a.mesh()
}
export const gateColors=['#cc624b','#437e94','#238363']
export function portals(){
 const a=new Art()
 gateColors.forEach((c,i)=>{
  const x=(i-1)*2.5
  for(const s of sides){
   a.box(c,x+s*1.125,1.66,0,.204,3.32,.315)
   a.box(cream,x+s*1.125,1.66,.163,.045,3.274,.014)
   a.box(c,x+s*1.125,.24,0,.321,.48,.49)
   a.box('#ffd47e',x+s*1.125,.47,0,.336,.08,.51)
  }
  a.box(c,x,3.15,0,2.44,.676,.341)
  a.box(c,x,.021,0,2.37,.032,.619)
 })
 return a.mesh()
}
