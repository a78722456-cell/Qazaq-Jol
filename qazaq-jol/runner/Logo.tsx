export function Logo(){
 return <svg viewBox="0 0 600 260" className="logo" role="img" aria-label="Qazaq Runner">
  <defs>
   <linearGradient id="q-white" x2="0%" y2="100%"><stop stopColor="#fffdf0"/><stop offset=".56" stopColor="#fffdf0"/><stop offset="1" stopColor="#e0f1d5"/></linearGradient>
   <linearGradient id="q-yellow" x2="0%" y2="100%"><stop stopColor="#fff0bd"/><stop offset=".43" stopColor="#ffd081"/><stop offset="1" stopColor="#f0a246"/></linearGradient>
   <g id="q-top" fillRule="evenodd">
    {[0,398].map(x=><path key={x} transform={'translate('+x+')'} d="M12 0H80Q95 0 95 16V82Q95 96 83 98L92 112L58 107L52 99H14Q0 99 0 84V15Q0 0 12 0ZM32 24Q29 24 29 28V71Q29 75 34 75H40L35 62H55L63 74Q67 74 67 70V28Q67 24 62 24Z"/>)}
    {[98,293].map(x=><path key={x} transform={'translate('+x+')'} d="M0 99L25 0H80L105 99H73L69 81H36L32 99ZM41 59H64L56 23H50Z"/>)}
    <path d="M205 0H289V23L245 76H291V99H203V76L248 23H205Z"/>
   </g>
   <g id="q-base" fillRule="evenodd">
    {[0,451].map(x=><path key={x} transform={'translate('+x+')'} d="M0 0H72Q86 0 86 15V47Q86 60 72 60L90 97H58L43 64H29V97H0ZM29 23V42H54Q58 42 58 38V27Q58 23 54 23Z"/>)}
    <path d="M93 0H122V69Q122 74 127 74H145Q150 74 150 69V0H178V80Q178 97 163 97H109Q93 97 93 80Z"/>
    {[185,278].map(x=><path key={x} transform={'translate('+x+')'} d="M0 0H32L59 53V0H86V97H54L27 45V97H0Z"/>)}
    <path d="M371 0H444V23H399V38H438V59H399V74H444V97H371Z"/>
   </g>
  </defs>
  <g strokeLinejoin="round" transform="translate(43,25) skewX(-9) rotate(-3 270 100)">
   {[['q-base',1,106],['q-top',24,0]].map(([id,x,y])=><g key={id} transform={`translate(${x},${y})`}>
    <use href={'#'+id} y="11" stroke="#184945" strokeWidth="22" fill="#184945"/>
    <use href={'#'+id} stroke="#184945" strokeWidth="20" fill="#184945"/>
    <use href={'#'+id} y="8" fill={y?'#b97135':'#81b4a4'} stroke="#184945" strokeWidth="4"/>
    <use href={'#'+id} fill={y?'url(#q-yellow)':'url(#q-white)'} stroke={y?'#fff1bd':'white'} strokeWidth="2"/>
   </g>)}
  </g>
 </svg>
}
export function Coin(){return <svg className="coin" viewBox="0 0 56 56" aria-hidden>
 <circle cx="28" cy="29" r="25" fill="#c47a30" stroke="#905521" strokeWidth="2"/>
 <circle cx="28" cy="26" r="23" fill="#ffd377" stroke="#fff6d0" strokeWidth="2.5"/>
 <circle cx="28" cy="26" r="17" fill="#f5b45b" stroke="#d69039" strokeWidth="2"/>
 <path d="M28 11L32 21L43 22L35 29L37 40L28 34L19 40L21 29L13 22L24 21Z" fill="#fff6d4"/></svg>}
