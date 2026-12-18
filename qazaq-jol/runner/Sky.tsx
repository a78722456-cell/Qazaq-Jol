export function Sky({active,route}:{active:boolean,route:number}){
 return <><svg className="sky" viewBox="0 0 1600 600" preserveAspectRatio="none" style={{height:active?'52%':'64%'}} aria-hidden>
  <defs>
   <linearGradient id="qa" x2="0%" y2="100%"><stop stopColor="#aedec9"/><stop offset=".44" stopColor="#bce5cb"/><stop offset=".8" stopColor="#d7eed4"/></linearGradient>
   <linearGradient id="qb" x2="0%" y2="100%"><stop stopColor="#507989"/><stop offset="1" stopColor="#94b3ad"/></linearGradient>
   <g id="cloud"><path fill="#dcebdc" d="M0 55Q5 27 36 32Q52 -12 96 18Q142 -35 185 28Q213 24 222 42Q260 37 270 58Q139 74 0 55Z"/><path fill="#fffcf0" d="M4 48Q15 26 36 32Q52 -12 96 18Q142 -35 185 28Q213 24 222 42Q251 37 261 52Q215 43 187 55Q167 31 121 43Q84 24 60 47Z"/></g>
  </defs>
  <path d="M0 0H1600V600H0Z" fill="url(#qa)"/>
  <g opacity=".94"><use href="#cloud" transform="translate(-63,124) scale(1.36)"/><use href="#cloud" transform="translate(320,72) scale(.58)"/><use href="#cloud" transform="translate(1143,107) scale(.76)"/><use href="#cloud" transform="translate(1369,169) scale(1.33)"/><use href="#cloud" transform="translate(327,202) scale(.76)"/><use href="#cloud" transform="translate(918,209) scale(.75)"/></g>
  {route===2&&[[81,178,260],[327,231,254],[491,182,241],[678,247,263],[877,218,225],[1091,255,262],[1324,205,254],[1512,162,227]].map(([x,y,w])=>
   <g key={x} transform={`translate(${x} ${y}) scale(${w/250},${(460-y)/240})`}>
    <path fill="url(#qb)" d="M-255 240L-127 105L-98 97L-44 28L-31 32L0 0L54 60L77 68L142 133L173 135L250 240Z"/>
    <path fill="#7f9eaa" d="M0 0L-18 91L-37 106L-62 174L-149 239H-255L-127 105L-98 97L-44 28L-31 32Z"/>
    <path fill="#fffef0" d="M-151 130L-98 82L-44 28L-31 32L0 0L54 60L77 68L125 119L52 87L44 97L4 47L14 88L-14 71L-72 142L-58 93Z"/>
    <path fill="#e3ebd9" d="M0 0L54 60L77 68L125 119L52 87L44 97L4 47L14 88L-6 58Z"/>
   </g>)}
  {route!==2&&<g>

   {route===1?Array.from({length:38},(_,i)=>{
    const h=61+42*Math.sin(32*i)+53*(i%3)
    return <g key={i} transform={`translate(${i*45} ${413-h})`}>
     <rect width="58" height={h} rx="6" fill={i%2?'#8fc1b5':'#9acbbc'}/>
     <rect width="43" height={h} rx="3" x="15" fill="#add4c3"/>
     {[0,1,2,3].map(j=><rect key={j} width="3" x={21+j*9} y="6" height={h-9} fill="#d1e8ce"/>)}
    </g>})
    :<><path fill="#8ac7c3" d="M0 322 Q560 270 1600 315V500H0Z"/><path fill="#bce3cd" d="M0 370L455 336L230 367L1110 338L1600 360V540H0Z"/></>}
  </g>}
  <path fill="#accf95" d="M0 411L282 279L540 363L623 332L765 390L1021 317L1208 365L1536 286L1600 316V600H0Z"/>
  <path fill="#b5d9a4" d="M0 440L197 356L550 412L777 387L946 409L1399 346L1600 411V600H0Z"/>
 </svg>
 {route!==2&&<div aria-hidden className="sun" style={{left:route===1?'74%':'26%',top:active?'15%':'19%'}}/>}</>
}
