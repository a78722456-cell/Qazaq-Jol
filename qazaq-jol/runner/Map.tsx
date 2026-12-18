import {MapPin,Play,X,Check} from 'lucide-react'
import {places} from './places'

function Terrain(){
 return <svg className="terrain" viewBox="0 0 800 420" preserveAspectRatio="none" aria-hidden>
  <defs>
   <g id="qrpine">
    <ellipse rx="24" ry="9" cy="3" fill="#6e9b51" opacity=".28"/>
    <path d="M-2 4V-26H3V4" fill="#936634"/>
    <path d="M0 -60L-18 -12H18Z" fill="#659755"/>
    <circle r="19" cy="-18" fill="#507e4a"/>
    <circle r="17" cy="-23" fill="#75a54d"/>
    <circle r="10" cy="-28" cx="-6" fill="#9ecb61"/>
   </g>
   <g id="qrpeak">
    <path d="M-120 0L0 -151L127 0Z" fill="#51798a"/>
    <path d="M-120 0L0 -151L-15 -72L8 -78L38 -8Z" fill="#87a6b0"/>
    <path d="M-73 -59L0 -151L74 -63L36 -82L25 -65L6 -97L-7 -85L-23 -104L-51 -69Z" fill="#fffdf1"/>
   </g>
   <g id="qrflower"><circle r="5" fill="#fff5cf"/><circle r="2.4" fill="#f3bb57"/><circle cx="-7" cy="4" r="3" fill="#83b65f"/></g>
  </defs>
  <path fill="#bce4cb" d="M0 0H800V420H0Z"/>
  <path fill="#b3d69f" d="M0 133Q46 101 188 128T450 124T800 136V177Q754 209 588 168T300 174T0 205Z"/>
  {[[-4,143,.72],[90,142,.94],[175,141,.6],[266,133,.81],[340,121,.57],[471,120,.66],[540,121,.78],[641,133,.66],[729,143,.94],[819,139,.74]].map(([x,y,s])=>
   <use key={x} href="#qrpeak" transform={`translate(${x},${y}) scale(${s})`}/>)}
  {[[86,222],[246,351],[425,317],[606,152],[712,359]].map(([x,y])=><ellipse key={x} cx={x} cy={y} rx="116" ry="51" fill="#b2d89f"/>)}
  <path d="M21 -10Q1 126 28 201T-12 437" stroke="#efd8a7" strokeWidth="51" fill="none"/>
  <path d="M21 -10Q1 126 28 201T-12 437" stroke="#76b8bf" strokeWidth="33" fill="none"/>
  <g transform="translate(23 224) rotate(-15)"><rect x="-46" y="-16" width="92" height="32" fill="#94663d"/>{Array.from({length:11},(_,i)=><rect key={i} x={-43+i*8} y="-13" width="7" height="26" fill="#e0ad71"/>)}</g>
  {[[88,153],[251,158],[566,161],[719,166],[56,376],[274,376],[388,333],[542,369],[759,387]].map(([x,y],i)=>
   <g key={x} transform={`translate(${x} ${y}) scale(${i%2?.84:1})`}>
    <use href="#qrpine" x="-24" y="4" transform="scale(.73)"/><use href="#qrpine" x="9" y="5"/><use href="#qrpine" transform="translate(28 10) scale(.63)"/><use href="#qrflower" x="-39" y="14"/>
   </g>)}
  {Array.from({length:27},(_,i)=><use key={i} href="#qrflower" x={54+(i*i*379+i*619)%714} y={157+(i*i*171+i*319)%248}/>)}
  {['#9aaa6d','#e6bd83','#fff6da','#fcecc5','#cdb690'].map((stroke,i)=><path key={i}
   d="M132 293 C290 345 263 137 400 137 S505 338 668 293" fill="none" stroke={stroke} strokeWidth={[62,61,56,46,3][i]} strokeDasharray={i===4?'7 12':undefined} transform={i===0?'translate(0 6)':undefined} strokeLinecap="round"/>)}
 </svg>
}

function PinArt({i}:{i:number}){
 return <svg viewBox="0 0 52 46" aria-hidden>
  <rect x="0" y="0" width="52" height="46" rx="10" fill="#c5e7e1"/>
  <circle cx="38" cy="11" r="7" fill="#ffdc81"/>
  <path d="M1 31Q14 22 27 31T51 31V38Q51 46 42 46H10Q1 46 1 37Z" fill="#95c775"/>
  {i===2?<><path d="M0 33L18 6L35 33Z" fill="#608692"/><path d="M11 16L18 6L25 17L19 14L17 17L15 14Z" fill="white"/><path d="M18 35L34 15L51 35Z" fill="#769e89"/><path d="M26 25L34 15L41 24L34 21L33 24Z" fill="white"/></>:i===1?<><path d="M16 36L23 28L16 15H36L29 28L35 36Z" fill="#fff9dc" stroke="#819e94" strokeWidth="1.4"/><circle cx="26" cy="13" r="9" fill="#eea842"/><circle cx="23" cy="10" r="3" fill="#fff5b5"/></>:<><path d="M1 35H51V39Q51 46 43 46H10Q1 46 1 39Z" fill="#65afb9"/><path d="M1 31L15 11L26 31L37 11L51 31M15 11V37M37 11V37" fill="none" stroke="#ffffff" strokeWidth="2.5"/><path d="M0 31H52" stroke="#497470" strokeWidth="4"/></>}
 </svg>
}

function Traveler(){
 return <svg viewBox="0 0 72 80" className="traveler" aria-hidden>
  <ellipse cx="34" cy="73" rx="27" ry="5" fill="#927348" opacity=".27"/>
  <path d="M27 56L27 70M42 55L50 69" stroke="#d0914f" strokeWidth="8" strokeLinecap="round"/>
  <path d="M27 69L27 72M50 68L51 71" stroke="#56382d" strokeWidth="8" strokeLinecap="round"/>
  <ellipse cx="34" cy="49" rx="16" ry="17" fill="#e4a75d"/>
  <ellipse cx="40" cy="49" rx="9" ry="14" fill="#fff1ca"/>
  <rect x="5" y="29" width="22" height="29" rx="6" fill="#117975"/>
  <rect x="5" y="29" width="22" height="13" rx="5" fill="#25ad9a"/>
  <rect x="13" y="39" width="6" height="6" rx="2" fill="#ffcf6f"/>
  <path d="M33 20L15 3Q14 26 30 27M51 19L69 3Q68 24 53 28" fill="#e1a761"/>
  <path d="M15 3L25 12L16 16Z M69 3L59 12L67 16Z" fill="#513229"/>
  <circle cx="42" cy="25" r="19" fill="#f5be75"/>
  <ellipse cx="43" cy="32" rx="17" ry="12" fill="#fff3d4"/>
  <ellipse cx="42" cy="13" rx="3" ry="5" fill="#fff3d4"/>
  {[35,53].map(x=><g key={x}><ellipse cx={x} cy="24" rx="3.4" ry="5" fill="#452f24"/><circle cx={x+1} cy="22" r="1.25" fill="white"/></g>)}
  <ellipse cx="45" cy="32" rx="9" ry="6" fill="#e7a363"/>
  <path d="M41 31L42 33M49 31L48 33M43 39Q45 41 47 39" stroke="#633a2c" strokeWidth="2" fill="none" strokeLinecap="round"/>
 </svg>
}

export function CityMap({route,select,close,play}:{route:number,select:(n:number)=>void,close:()=>void,play:()=>void}){
 const city=places[route]
 return <div className="shade"><section role="dialog" aria-label="Карта городов" className="route-map">
  <div className="map-head"><h2>Выбери город</h2><button className="circle" onClick={close} aria-label="Закрыть"><X/></button></div>
  <div className="atlas">
   <Terrain/>
   {places.map(({name},i)=><button key={name} style={{left:[16.5,50,83.5][i]+'%',top:(i===1?32.6:69.8)+'%'}}
    aria-pressed={route===i} className="pin" onClick={()=>select(i)}>
    <span className="plaque"><PinArt i={i}/>{name}</span>
    {i===route&&<Traveler/>}
    <span className="disc">{i+1}{i===route&&<Check size={18}/>}</span>
   </button>)}
  </div>
  <div className="map-foot">
   <div><strong><MapPin/>{city.name}</strong><p>{city.sites.join(' · ')}</p></div>
   <button className="gold" onClick={play}><Play fill="white"/> Играть</button>
  </div>
 </section></div>
}
