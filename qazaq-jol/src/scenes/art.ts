export const svg=(box:string,body:string)=>`<svg viewBox="${box}" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">${body}</svg>`
export const at=(x:number,y:number,k:number,s:string)=>`<g transform="translate(${x} ${y}) scale(${k})">${s}</g>`
const paths={
  game:'M7 5h10q3 0 4 5l1 7q0 5-5 1l-2-2H9l-2 2q-5 4-5-1l1-7q1-5 4-5ZM6 11h4M8 9v4m7-1h.2M18 10h.2',
  plus:'M5 12h14M12 5v14',minus:'M5 12h14',left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',up:'M5 15l7-7 7 7',down:'M5 9l7 7 7-7',
  arrow:'M4 12h16m-6-6 6 6-6 6',cross:'M6 6l12 12M18 6L6 18',check:'M4 12l5 5L20 6',
  lock:'M8 10V7a4 4 0 0 1 8 0v3M6 10h12v10H6zM12 14v2',
  map:'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3ZM9 2v17m6 3V5',
  mic:'M9 6a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 11v1a7 7 0 0 0 14 0v-1M12 19v3',
  cards:'M9 6l9-2 4 14-10 3zM6 5H3v15h5M12 11l5-1m-4 5 5-1',
  user:'M7 8a5 5 0 1 0 10 0A5 5 0 1 0 7 8ZM3 21q0-6 9-6t9 6',
  find:'M3 10a7 7 0 1 0 14 0 7 7 0 0 0-14 0M15 15l6 6',
  fit:'M3 9V4h6m6 0h6v5m0 6v5h-6m-6 0H3v-5',
  point:'M4 10a8 8 0 0 1 16 0q0 5-8 12Q4 15 4 10ZM9 10a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
  flag:'M5 22V4q4-3 8-1t8 0v11q-4 2-8 0t-8 1',
  route:'M7 18h9q5 0 5-4t-5-4H8Q3 10 3 7t5-3h9M1 18a3 3 0 1 0 6 0 3 3 0 1 0-6 0M17 4a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  focus:'M2 12h5m10 0h5M12 2v5m0 10v5M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0',
  demo:'M2 4h20M4 4v12h16V4M12 16v4m-4 1 4-2 4 2M10 7l5 3-5 3Z',
  menu:'M4 6h16M4 12h16M4 18h16',star:'M12 2l3 7 7 .5-5 5 1 7-6-3-6 3 1-7-5-5L9 9Z'
}
export const ico=(key:string)=>svg('0 0 24 24',`<path d="${paths[key]}" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`)
export const logo=svg('0 0 48 52',`<path fill="#11694e" d="M24 51Q3 34 3 22a21 21 0 1 1 42 0q0 12-21 29"/>
 <g fill="none" stroke="#ffda74" stroke-width="3.5" stroke-linecap="round"><path d="M24 37V22Q24 9 14 14C4 20 18 29 18 20M24 22Q24 9 34 14C44 20 30 29 30 20M16 30l8 5 8-5"/></g><path fill="#ffda74" d="M24 6l4 5-4 5-4-5z"/>`)
export const fir=`<ellipse cy="16" rx="14" ry="4" fill="#3a714c" opacity=".2"/><rect x="-2" y="2" width="4" height="15" rx="1" fill="#905c3c"/><path fill="#34775e" d="M0-23L15 10Q0 15-15 10Z"/><path fill="#58955f" d="M0-27L12 0Q0 6-12 0Z"/><path fill="#7da865" d="M0-28V2L-12 0Z"/>`
export const hills=`<path d="M-6 69L25 32 42 48 67 9 126 69Z" fill="#799aa8"/><path d="M11 68L49 17 98 69Z" fill="#538495"/><path d="M49 17l12 49H14Z" fill="#9eb7b8"/><path d="M28 45l21-28 23 25-15-5-6 10-8-10-9 8ZM56 27L67 9l28 29-17-7-6 6-7-12-4 6Z" fill="#fffcf0"/>`
const windows=(n:number)=>Array.from({length:n},(_,i)=>`<path d="M${i*12} 0v14" stroke="#326377" stroke-width="6"/>`).join('')
const flag='<path d="M0 0v-26" stroke="#58625b" stroke-width="2"/><path d="M1-26q10-4 20 0v12q-10-4-20 0" fill="#0eafb9"/><circle cx="10" cy="-21" r="3" fill="#ffd258"/>'
const horse=`<path fill="#88613e" d="M0 30l4-17-2-5 5-2 5 6h13l8-11 8 8-2 6-5-3-4 9 4 10h-4l-7-9H12L5 31ZM13 12l-1-12q6-8 9 0l1 12"/><circle cx="16" cy="-6" r="4" fill="#88613e"/><path stroke="#593d2d" d="M21 16L27-16" stroke-width="2"/>`
const dome=`<path d="M0 0C-18-19-4-17 4-31Q24-9 9 0" fill="#ecc046"/><path d="M4-31Q-2-8 3-2L0 0Q-16-10 4-31" fill="#fff099"/><path d="M4-31v-10m-3 4h6" stroke="#895d24" stroke-width="2"/>`
const details:Record<string,string>={
 school:'<path fill="#ffd691" d="M14 37h92v36H14z"/><path fill="#bc664c" d="M9 37l8-11h86l8 11z"/><path fill="#fff2cf" d="M42 72V30L60 15l18 15v42z"/><path d="M39 31l21-18 21 18" fill="none" stroke="#bc664c" stroke-width="5"/><path fill="#428292" d="M19 43h17v10H19zm0 15h17v10H19zm65-15h17v10H84zm0 15h17v10H84zM50 49h20v24H50z"/><circle cx="60" cy="33" r="9" fill="white"/><path d="M60 26v7l5 3" stroke="#22565e" stroke-width="2" fill="none"/>',
 library:'<path fill="#d1ad7f" d="M12 30h96v42H12z"/><path fill="#427b86" d="M17 33h86v38H17z"/><path stroke="#fff0cf" stroke-width="8" d="M20 31v40m20-40v40m40-40v40m20-40v40M9 71h102"/><path fill="#ffecb5" d="M6 31L60 7l54 24v4H6z"/><path fill="#32756c" d="M47 17q8-1 13 3 6-4 13-3v11q-6-1-13 3-6-4-13-3z"/><path d="M60 20v10" stroke="white" stroke-width="2"/>',
 tent:'<path d="M8 68Q53 51 68 9Q78 51 113 68Z" fill="#fff8e2" stroke="#82b4bc" stroke-width="2"/><path d="M68 10L34 68M68 10L53 68M68 10L72 68M68 10L94 68" stroke="#92c5d2" stroke-width="2"/><rect x="10" y="65" width="101" height="8" rx="3" fill="#528da0"/>',
 fortress:'<path fill="#af7445" d="M13 33H107V73H13Z"/><path fill="#e8ac66" d="M7 72V24H16V30H23V24H32V72ZM88 72V24H97V30H104V24H113V72ZM39 72V17H48V24H55V17H64V24H71V17H80V72Z"/><path fill="#664637" d="M48 73V53Q59 28 71 53V73ZM16 39H22V50H16ZM97 39H103V50H97Z"/>',
 mosque:'<path fill="#fefbf0" d="M22 73V44H98V73ZM12 72V21H19V72ZM101 72V21H108V72Z"/><path fill="#2a9eb1" d="M34 44Q32 30 60 13Q88 30 86 44ZM9 21L15 7L22 21ZM98 21L104 7L111 21Z"/><path fill="#256581" d="M50 73V57Q60 42 70 57V73ZM29 57H38V67H29ZM82 57H91V67H82Z"/><path d="M60 14V6M25 45H95" stroke="#f8bd55" stroke-width="3"/>',
 bridge:`<path fill="#46b4c3" d="M-2 60h128v28H-2z"/><path stroke="#b4e9dc" stroke-width="2" d="M6 76h29m23 5h31M47 71h16m40 3h20"/><path d="M18 55v16m83-16v16" stroke="#8b8a79" stroke-width="8"/>
 <path d="M-5 52h133v8H-5z" fill="#4c6364"/><path d="M8 53Q60-16 113 53" fill="none" stroke="#556f75" stroke-width="5"/><path d="M8 51Q60-18 113 51" fill="none" stroke="#fffdee" stroke-width="4"/>
 <path d="M18 53V40m10 13V32m10 21V24m11 29V20m11 33V19m11 34V20m11 33V25m11 28V32m10 21V40M0 51h120" stroke="#fffdf2" stroke-width="2"/>`,
 tower:`<path fill="#70a8ae" d="M8 67V42h13v25h8V29h10v38h44V37h11v30h6V45h10v24Z"/><path d="M45 71Q61 48 44 23H76Q59 48 75 71Z" fill="#fff6cf" stroke="#be9754" stroke-width="2"/>
 <circle cx="60" cy="23" r="17" fill="#dd9224"/><circle cx="58" cy="20" r="14" fill="#fbc047"/><circle cx="52" cy="15" r="5" fill="#fff1ac"/>
 <path d="M47 72L40 19 60 44 80 19 73 72M54 72L49 31m17 41 5-41" fill="none" stroke="#fffefa" stroke-width="3"/><path d="M38 73h44" stroke="#ac8044" stroke-width="5"/>`,
 mountains:hills+'<path d="M0 63Q53 42 120 63V86H0" fill="#93bf72"/>'+at(34,60,.8,fir)+at(88,65,1,fir)+at(17,63,.55,fir),
 square:at(54,38,1,flag)+`<path fill="#fff6de" d="M11 39h99v32H11z"/><path d="M12 40h96" stroke="#5199a8" stroke-width="6"/>${at(18,45,1,windows(8))}<path fill="#efd1a3" d="M36 67V38l24-12 24 12v29Z"/><path d="M48 67V43h24v24" fill="#34727f"/><path d="M12 70h97" stroke="#c89350" stroke-width="5"/>`,
 riders:at(22,34,.94,horse)+at(58,32,1,horse)+'<path d="M18 61h84v10H18" fill="#d6aa76"/>',
 quay:`<path d="M0 42h120v45H0" fill="#5fc4d2"/><path d="M0 65h120v18H0" fill="#e0bb89"/><path d="M0 53h120M0 59h120M21 67V24m-5-2h10m60 45V24m-5-2h10M48 66V53m18 13V53" stroke="#465d56" stroke-width="3"/><path d="M21 13v8m65-8v8" stroke="#ffcf60" stroke-width="10"/>`,
 monument:'<path fill="#b5aba2" d="M43 70L57 18h9l12 52"/><path fill="#fffdf0" d="M49 69l8-51h6l3 51"/><path fill="#efa924" d="M60 20Q36 7 46 3l14 8 14-8Q82 10 60 20"/><path fill="#fdf2d9" d="M18 47h16v14h52V47h16v22H18z"/><path d="M22 72h78" stroke="#ae905e" stroke-width="5"/>',
 museum:'<path d="M10 72V32l65-14v50M70 72V40l40-9v40" fill="#fffbe9"/><path fill="#69a7b4" d="M11 49h60v17H11zm67-2h30v19H78z"/><path d="M42 67V33l31-6v40" fill="#2f7488"/><path d="M6 71h108" stroke="#c0ac88" stroke-width="5"/>',
 park:at(38,44,1.5,fir)+at(70,49,1.25,fir)+at(91,50,.9,fir)+'<path d="M16 73Q25 48 55 53T81 39" stroke="#fff0c8" stroke-width="9" fill="none"/>',
 music:'<path d="M15 70V37h90v33" fill="#d68b54"/><path d="M6 40l15-19h77l15 19" fill="#6e4b35"/><path d="M38 72V35l22-24 22 24v36" fill="#9f5b3a"/><path d="M33 39L60 8l27 31" fill="none" stroke="#ffdeb4" stroke-width="4"/>'+at(24,47,1,windows(7)),
 church:'<path fill="#f2af55" d="M17 72V40h21v9h7V27h30v22h8V40h21v32"/>'+at(25,43,.74,dome)+at(57,30,.73,dome)+at(91,43,.74,dome)+'<path fill="#f86049" d="M26 52l34-18 35 18"/><path fill="#fff0cd" d="M45 72V51h30v21"/>'+at(24,55,1,windows(7))
}
export function art(id:string){
 return svg('0 0 120 84',`<rect width="120" height="84" fill="${id==='bridge'?'#afdfdf':id==='tower'?'#cce7f2':'#cbe8ee'}"/><circle cx="90" cy="21" r="13" fill="#ffe494"/>
 <path d="M0 49Q24 26 55 47T120 30V84H0" fill="#acd494"/><path d="M0 60Q68 47 120 59V84H0" fill="#7fb679"/>
 <path d="M11 22h25m-14-5h8" stroke="#fffc" stroke-width="5" stroke-linecap="round"/>
 ${id==='bridge'?'':at(12,53,.78,fir)+at(108,54,.7,fir)}${details[id]||details.park}`).replace('<svg ','<svg preserveAspectRatio="xMidYMid slice" ')
}
// Сайгак с хоботком, шагами и рюкзаком. Положение земли постоянно.
export function saiga(pose='stand'){
 return svg('0 0 130 138',`<ellipse cx="64" cy="127" rx="44" ry="7" fill="#203b32" opacity=".16"/>
 <g class="legs">${[40,76].map(x=>`<g transform="translate(${x} 101)"><path d="M0 0l4 22h12V0" fill="#cc8d52"/><path d="M2 22q8-6 16 0l2 5H2Z" fill="#523f37"/></g>`).join('')}</g>
 <rect x="30" y="67" width="62" height="45" rx="22" fill="#e0a261"/><ellipse cx="79" cy="92" rx="14" ry="19" fill="#ffe6b9"/>
 <g class="pack"><rect x="10" y="53" width="45" height="50" rx="13" fill="#087b77"/><rect x="7" y="54" width="46" height="19" rx="8" fill="#28b9b1"/><rect x="14" y="79" width="26" height="16" rx="5" fill="#29aea6"/><rect x="22" y="67" width="8" height="11" rx="2" fill="#ffd55c"/></g>
 <path d="M48 43Q14 40 21 8Q46 8 56 32M90 29Q104 2 122 6Q123 34 96 39" fill="#c78647"/>
 <path d="M21 9Q33 8 43 17L26 30Q22 25 21 9M123 6Q110 4 101 16L117 24Z" fill="#493d37"/>
 <path d="M36 51Q35 19 71 18Q103 16 106 48Q115 83 80 87Q34 84 36 51" fill="#f5bd72"/>
 <path d="M40 54Q36 38 53 35Q68 32 77 57Q83 25 99 35Q112 48 99 68L78 84Q48 82 40 54" fill="#ffe6b9"/>
 ${[58,94].map(x=>`<ellipse cx="${x}" cy="48" rx="6.5" ry="9" fill="#342c25"/><circle cx="${x-2}" cy="45" r="2.3" fill="white"/>`).join('')}
 <path d="M73 48Q81 39 89 51Q96 62 110 64Q124 68 111 82Q94 99 71 81Q62 76 73 48" fill="#dfa368"/>
 <ellipse cx="97" cy="75" rx="21" ry="13" fill="#f8c993"/><path d="M85 74l3-2m15-1 3 2" stroke="#603f31" stroke-width="5" stroke-linecap="round"/>
 <path d="M87 80q8 8 15 0" stroke="#743b2a" stroke-width="2.5" fill="none" stroke-linecap="round"/>
 ${pose==='card'?'<g transform="translate(63 93) rotate(-10)"><rect width="58" height="36" rx="3" fill="#fffaf0"/><path fill="#58a589" d="M3 32l18-22 14 17 7-7 12 12Z"/><circle cx="43" cy="9" r="6" fill="#ffca42"/></g>':''}`)
}
