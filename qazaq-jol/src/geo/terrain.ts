import balkhash from '../../assets/balkhash.json'
import earth from '../../assets/earth.json'
import {at,fir,hills} from '../scenes/art'
import type {Point} from '../data/routes'
// Сферический Меркатор в угловых единицах. Y направлена вниз.
export const project=([lon,lat]:number[]):Point=>[lon,-180/Math.PI*Math.asinh(Math.tan(lat*Math.PI/180))]
export function box(points:Point[]){
 const xs=points.map(p=>p[0]),ys=points.map(p=>p[1])
 const x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y
 return {x:x+w/2,y:y+h/2,w,h}
}
export const bounds=box(earth.kz.flat().map(project))
const landPath=(a:number[][][],closed=true)=>a.map(r=>'M'+r.map(p=>project(p).map(n=>n.toFixed(4)).join(' ')).join('L')+(closed?'Z':'')).join('')
const outline=landPath(earth.kz)
const pt=(x:number,y:number,k:number,art:string)=>at(...project([x,y]),k,art)
const caption=(x:number,y:number,txt:string,size:number,fill:string,space=.16)=>`<text x="${x}" y="${project([0,y])[1]}" font-size="${size}" font-weight="700" text-anchor="middle" fill="${fill}" letter-spacing="${space}">${txt}</text>`
const trees=at(0,0,1,fir)+at(20,-4,1.4,fir)+at(43,1,.85,fir)
const ranges=at(-45,0,.8,hills)+at(0,-20,1,hills)
export function countryArt(){
 return `<defs>
 <clipPath id="border"><path d="${outline}"/></clipPath>
 <linearGradient id="country" x2=".3" y2="1"><stop stop-color="#9ecc91"/><stop offset=".55" stop-color="#cfe199"/><stop offset="1" stop-color="#f1d799"/></linearGradient>
 <pattern id="grass" width="2.78" height="2.63" patternUnits="userSpaceOnUse">
 <path d="M.17 .34L.1 .23M.22 .31V.15M.29 .35L.4 .2M1.9 2l.06-.13M1.85 2l-.04-.1" stroke="#64965a" stroke-width=".051" stroke-linecap="round"/>
 <circle cx="1.43" cy="1" r=".068" fill="#62954e"/><circle cx="1.27" cy="1.15" r=".05" fill="#62954e"/>
 </pattern>
 </defs>
 <path d="${landPath(earth.countries)}" fill="#eee8cd" stroke="#cfcdb3" stroke-width=".055"/>
 <path d="${outline}" transform="translate(0 .18)" fill="#9ba783" stroke="#b6bd92" stroke-width=".3"/>
 <path d="${outline}" fill="url(#country)" stroke="#fffbe4" stroke-width=".38"/>
 <g clip-path="url(#border)">
  <path d="M42-54Q46-70 56-63T74-67T95-48V-39H42Z" fill="#ecd896" opacity=".55"/>
  <path d="M42-70Q53-55 64-65T89-60V-80H42Z" fill="#9ed294" opacity=".5"/>
  <path d="M53-61q3-4 9-1t11-1 14 5-9 1-12 0-13-4" fill="#b4cd80" opacity=".48"/>
  <path d="${outline}" fill="url(#grass)" opacity=".42"/>
 </g>
 <path d="${outline}" fill="none" stroke="#679960" stroke-width=".09"/>
 <path d="${landPath(earth.rivers,false)}" fill="none" stroke="#8ac7c4" stroke-width=".068"/>
 <path d="${landPath([...earth.lakes,balkhash])}" fill="#76c4cf" stroke="#a0d4cc" stroke-width=".07"/>
 <g opacity=".89">${[[55.4,50.2],[64.1,52.8],[67.6,51.7],[74.8,51.9],[79,50],[83.7,49],[59.3,48.9],[61.4,46.8],[79.9,45.1],[68.7,44.1],[71.4,49.6],[51.2,50.6],[64.8,49.3],[71.4,46.4]].map(([x,y])=>pt(x,y,.025,trees)).join('')}
 ${[[84,49],[81.2,46],[78.9,43.6],[71,42.6],[69.3,42.1],[58.2,48.6]].map(([x,y])=>pt(x,y,.019,ranges)).join('')}</g>
 ${caption(64.7,47.9,'КАЗАХСТАН',.83,'#537c4d',.25)}
 ${caption(54.4,53.7,'РОССИЯ',.57,'#969779')}${caption(63,41,'УЗБЕКИСТАН',.45,'#a59774')}
 ${caption(85,44,'КИТАЙ',.53,'#a19775')}${caption(74.4,40.9,'КЫРГЫЗСТАН',.39,'#9e946e')}
 ${caption(49.3,43.3,'Каспийское',.53,'#247689',.01)}${caption(49.3,42.8,'море',.53,'#247689',.01)}
 ${caption(60.6,44,'Арал',.44,'#387e8b',.01)}${caption(75.8,47.53,'Балхаш',.43,'#317686',.01)}`
}
