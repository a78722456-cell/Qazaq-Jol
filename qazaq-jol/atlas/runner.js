// Perspective track. Obstacles affect the jump counter only, never language marks.
function trackArt(city){
 const towers=Array.from({length:17},(_,i)=>{
  const x=i*46-6,h=24+(i*31%46);
  return `<g transform="translate(${x} ${156-h})"><rect width="40" height="${h}" rx="4" fill="${['#88b4bd','#75a2b3','#a9c2ba'][i%3]}"/>
  <path d="M8 10h24m-24 9h24m-24 9h24" stroke="#e2f5ed" stroke-width="4" stroke-dasharray="5 4"/></g>`;
 }).join('');
 const landmark=[
  `${towers}<path d="M521 163Q521 100 494 60H559Q536 98 536 163Z" fill="ivory"/>
  <circle cx="527" cy="54" r="29" fill="#efa72d"/><circle cx="521" cy="48" r="24" fill="#fed767"/><circle cx="515" cy="42" r="9" fill="#fff4bb"/>
  <path d="M526 162L503 46M530 162L551 46M529 161V79M488 61Q527 122 566 61" fill="none" stroke="white" stroke-width="6"/>`,
  `${at(-130,-20,3,hills)}${at(142,-37,3.3,hills)}${at(426,-32,3.1,hills)}<path d="M0 34L410 114M0 45L410 125" stroke="#34596d" stroke-width="2"/><path d="M111 63v16" stroke="#34596d" stroke-width="5"/><rect x="88" y="76" width="46" height="36" rx="8" fill="#e66745"/><path d="M94 91h34" stroke="#fcf8ee" stroke-width="13"/>`,
  `${towers}<path fill="#53b3d0" d="M0 146H720V204H0Z"/><path d="M0 147Q163 -65 314 147M436 147Q592 -54 720 147" fill="none" stroke="white" stroke-width="10"/>
  <path d="M46 95v52m40-86v86m36-100v100m39-104v104m35-94v94m38-78v78m38-48v48" stroke="#fff" stroke-width="4"/><path d="M0 147H720" stroke="#537b8d" stroke-width="9"/>`
 ][city];
 return `<svg viewBox="0 0 720 420" preserveAspectRatio="none" aria-hidden="true" class="gLandscape">
 <defs><linearGradient id="gSky" x2="0" y2="1"><stop stop-color="#64caf2"/><stop offset=".47" stop-color="#e7fbec"/></linearGradient>
 <linearGradient id="gRoad" x2="0" y2="1"><stop stop-color="#8a91ad"/><stop offset="1" stop-color="#58547f"/></linearGradient></defs>
 <rect width="720" height="420" fill="url(#gSky)"/><circle cx="192" cy="57" r="38" fill="#ffe177"/>
 <path d="M29 53h92m-40-13H57m532 18h102m-29-12h-37" fill="none" stroke="#fffc" stroke-width="15" stroke-linecap="round"/>
 ${landmark}
 <path d="M0 167Q105 126 270 163T720 161V420H0Z" fill="#88cc86"/>
 <path d="M0 184Q140 148 360 175T720 184V420H0Z" fill="#59af7c"/>
 <path d="M306 162H414L815 420H-95Z" fill="url(#gRoad)" stroke="#ffe7a4" stroke-width="9"/>
 <path d="M342 163L208 420M378 163L512 420" fill="none" stroke="#fffa" stroke-width="4" stroke-dasharray="16 14" class="gLines"/>
 ${[[32,219,3.2],[124,190,2.1],[195,176,1.6],[246,166,1.2],[683,220,3.5],[610,182,2],[548,177,1.6],[482,166,1.1]].map(([x,y,k])=>at(x,y,k,fir)).join('')}
 </svg>`;
}
function raceCover(){return trackArt(1)}

function raceMenu(){
 const signal=gameFrame(gameTop('Жол жарысы')+
  '<iframe id="qazaqRun" title="Жол жарысы · Qazaq Runner" allow="microphone; fullscreen" allowfullscreen></iframe>');
 bindBack();
 const frame=$('qazaqRun');
 frame.dataset.player=schoolData.user.id;
 frame.addEventListener('run-finished',({detail})=>{
  const city=names.indexOf(detail.city);
  if(city<0)return;
  const back=$('gBack');
  back.disabled=true;
  back.setAttribute('aria-busy','true');
  gameAction({action:'runnerResult',city,correct:detail.correct,score:detail.score},()=>{}).finally(()=>{
   back.disabled=false;
   back.removeAttribute('aria-busy');
  });
 },{signal});
 signal.addEventListener('abort',()=>frame.contentWindow?.dispatchEvent(new Event('runner-close')),{once:true});
 frame.src='/runner.html';
}
