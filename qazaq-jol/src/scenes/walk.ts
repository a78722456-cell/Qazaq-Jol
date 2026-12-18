import {at,art,fir,hills} from './art'
import type {City,Point} from '../data/routes'
export const pos=(c:City,mobile:boolean)=>c.stops.map(p=>p.scheme[mobile?'phone':'wide'])
const bush=`<ellipse cx="3" cy="14" rx="25" ry="10" fill="#49763b" opacity=".23"/><rect x="-4" y="-6" width="8" height="24" rx="3" fill="#9b7243"/>
 <circle cy="-13" r="25" fill="#527f4d"/><circle cx="-4" cy="-21" r="23" fill="#78a956"/><circle cx="-11" cy="-30" r="12" fill="#9bc964"/>`
const grove=at(0,0,.8,bush)+at(38,-28,1.7,fir)+at(55,5,1.07,bush)+at(26,12,.57,bush)
const flowers='<circle r="19" fill="#95ba69"/><circle cx="-10" cy="2" r="5" fill="#fff"/><circle cx="4" cy="8" r="5" fill="#f19660"/><circle cy="-6" r="6" fill="#ffd150"/>'
export function walkArt(c:City,mobile:boolean){
 const [a,b,d]=pos(c,mobile)
 const water=mobile?'M98-800C-25 12 227 44 77 443S202 983 12 1376L106 2300':'M100-800C225 54 64 112 165 324S-84 990 155 1700'
 const segments=mobile?[`M${a}C130 516 674 334 ${b}`,`M${b}C443 920 67 799 ${d}`]:
   [`M${a}C570 624 507 291 ${b}`,`M${b}C988 318 813 650 ${d}`]
 const road=segments[0]+segments[1].replace('M'+b,'')
 const dot=(p:Point,k:number,body:string)=>at(...p,k,body)
 const groups=mobile?[[10,180],[371,83],[558,353],[266,530],[657,546],[681,863],[479,927],[129,878],[160,1290],[595,1191],[420,1355]]:
 [[258,281],[317,178],[527,193],[973,157],[1188,321],[1132,200],[599,599],[771,541],[281,766],[1091,741],[692,809],[1254,574],[442,369],[990,386],[904,786]]
 const building=(i:number,x:number,y:number)=>`<svg x="${x}" y="${y}" width="135" height="95" viewBox="0 0 120 84" style="clip-path:inset(0 round 23px)">${art(c.stops[i].art)}</svg>`
 return `<defs><pattern id="meadow" width="174" height="142" patternUnits="userSpaceOnUse">
 <path d="M16 35l-4-7m8 6v-9m4 10 5-6M95 92v-9m-4 9-4-4m12 5 4-8" stroke="#94b96a" stroke-width="3" stroke-linecap="round"/>
 <ellipse cx="123" cy="24" rx="6" ry="3" fill="#a1c07b"/><ellipse cx="132" cy="29" rx="4" ry="2" fill="#8fb46e"/>
 <circle cx="45" cy="110" r="3.5" fill="#fffae2"/><circle cx="53" cy="101" r="3" fill="#f5c351"/></pattern></defs>
 <rect x="-1600" y="-1600" width="4900" height="4600" fill="${c.cityId==='atyrau'?'#dce4b8':c.cityId==='almata'?'#bce4c9':'#c1e6c0'}"/>
 ${groups.map(([x,y])=>`<ellipse cx="${x}" cy="${y}" rx="116" ry="70" fill="#aaca7c" opacity=".56"/>`).join('')}
 <rect x="-1600" y="-1600" width="4900" height="4600" fill="url(#meadow)"/>
 ${['almaty','almata'].includes(c.cityId)?Array.from({length:8},(_,i)=>at(i*192-90,-56+i%2*28,2.6,hills)).join(''):''}
 ${['#e9d4a0','#a4d9d0','#72b9c8','#8dced0'].map((color,i)=>`<path d="${water}" fill="none" stroke="${color}" stroke-width="${[161,139,109,4][i]}" ${i===3?'stroke-dasharray="35 43"':''}/>`).join('')}
 ${at(mobile?-68:0,mobile?539:327,1,'<g transform="rotate(-13)"><rect width="302" y="-24" height="48" rx="9" fill="#a0693c"/><path d="M0 0h302" stroke="#e8b579" stroke-width="36" stroke-dasharray="10 2"/><path d="M5-22H296M5 22H296" stroke="#684f35" stroke-width="6"/></g>')}
 ${groups.map(([x,y],i)=>at(x,y,.78+i%4*.18,grove)+at(x+86,y+22,.72,flowers)).join('')}
 <circle cx="${d[0]}" cy="${d[1]}" r="78" fill="#e2c68e" stroke="#fff2c3" stroke-width="7"/>
 <path d="${road}" stroke="#8ba96c" transform="translate(0 9)" stroke-width="103" fill="none" stroke-linecap="round"/>
 ${['#d7ba85','#fff7d6','#faedc7','#d1b88a'].map((color,i)=>`<path d="${road}" fill="none" stroke="${color}" stroke-width="${[101,93,79,4][i]}" stroke-linecap="round" ${i===3?'stroke-dasharray="9 13"':''}/>`).join('')}
 ${segments.map((path,i)=>`<path id="seg${i}" d="${path}" fill="none" stroke="#23765a" stroke-width="10" stroke-linecap="round" stroke-dasharray="0 4000"/>`).join('')}
 ${c.stops[0].number?'':mobile?building(0,320,259)+building(1,320,560)+building(2,395,1203):building(0,200,567)+building(1,696,366)+building(2,1128,589)}
 ${c.stops[0].number&&c.stops[0].number!==1?'':dot([a[0]-51,a[1]-22],1,'<path d="M0 0v-82" stroke="#806046" stroke-width="7"/><path d="M0-82h-47l14 14-14 15H0" fill="#ffbd37"/>')}
 ${c.stops[2].number&&!c.stops[2].final?'':dot([d[0]+52,d[1]-29],1,'<path d="M0 0v-75" stroke="#755639" stroke-width="7"/><path d="M1-72h55l-12 15 12 14H1" fill="#19725d"/><path d="M11-60l7 7 16-15" fill="none" stroke="#fff" stroke-width="4"/>')}`
}
