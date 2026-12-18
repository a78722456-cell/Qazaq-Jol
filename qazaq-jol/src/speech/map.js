// Центр маркера идёт по западному и северному тротуарам.
const routePath = 'M180 470V130H650'
function tree(x,y,k=1,light=false){
  return at(x,y,k,`<ellipse cy="19" cx="4" rx="20" ry="9" fill="#307a64" opacity=".2"/>
    <rect x="-4" y="-4" width="8" height="25" rx="3" fill="#995d40"/>
    <path fill="${light?'#62ae51':'#148969'}" d="M-21-8Q-18-39 0-39T21-8C29 20-29 20-21-8"/>
    <ellipse cx="-4" cy="-16" rx="16" ry="20" fill="${light?'#9cd64d':'#42bb79'}"/>
    <ellipse cx="-9" cy="-23" rx="5" ry="8" transform="rotate(26 -9 -23)" fill="#fff" opacity=".29"/>`)
}
function trees(points){
  return points.map(([x,y,s],i)=>tree(x,y,s,i%3===1)).join('')
}
const library = `
  <rect x="-115" y="115" width="242" height="14" rx="7" fill="#144258" opacity=".18"/>
  <rect x="-101" y="38" width="202" height="74" fill="#ffc673"/>
  <path fill="#23607a" d="M-89 65h32v40h-32zm73 10a16 16 0 0 1 32 0v31h-32zm72-10h32v40H56z"/>
  <path stroke="#83c3c9" stroke-width="4" d="M0 61v44m-73-40v38M72 65v38M-89 81h32m113 0h32"/>
  ${[-96,-50,32,78].map(x=>at(x,0,1,'<rect y="51" width="18" height="55" fill="#fffbde"/><path d="M14 51h4v55h-4z" fill="#ffdfa8"/><path d="M-3 50h24v8H-3zm0 50h24v7H-3z" fill="#fff5cc"/>')).join('')}
  <path fill="#fff6d4" d="M-106 106h212v8h-212z"/><path fill="#da9a5e" d="M-111 114h222v7h-222z"/>
  <path fill="#116a70" d="M-116 40L0-10l116 50v11h-232z"/>
  <path fill="#23a69a" d="M-115 40L0-10l115 50z"/>
  <path fill="#fff3cf" d="M-85 40L0 3l85 37z"/>
  <circle cy="25" r="25" fill="#ffb72e" stroke="#116a70" stroke-width="4"/>
  <path d="M0 19Q-8 15-16 16v17q8-1 16 3 8-4 16-3V16Q8 15 0 19" fill="white"/><path d="M0 19v17" stroke="#cb842a" stroke-width="2"/>`
const park = `<rect x="-4" y="0" width="134" height="97" rx="26" fill="#85ce77" stroke="#61b875" stroke-width="3"/>
  <path d="M5 72Q40 95 71 71T128 64" stroke="#ffe4a7" stroke-width="13" fill="none"/>
  ${trees([[23,49,.88],[72,37,.78],[103,45,1.04]])}
  <ellipse cx="59" cy="67" rx="30" ry="5" fill="#2f6e56" opacity=".23"/>
  <path d="M40 44v23m37-23v23" stroke="#344e53" stroke-width="4" stroke-linecap="round"/>
  <g fill="#ffc263" stroke="#934421" stroke-width="2"><rect x="35" y="42" width="48" height="10" rx="2"/><rect x="32" y="55" width="54" height="6" rx="2"/></g>
  <path d="M10 59h3m91 23h3m10-5h3" stroke="#fff5cd" stroke-width="5" stroke-linecap="round"/>`
const school = `<path d="M65 5v-41" stroke="#415762" stroke-width="4"/><path fill="#16aabe" d="M67-36q16-6 34 0v20q-18-6-34 0z"/><circle cx="82" cy="-27" r="5" fill="#ffdb53"/>
  <rect y="21" width="134" height="73" rx="4" fill="#ffa961"/><path d="M-5 27L6 6h122l11 21" fill="#d94e45"/>
  ${[6,29,86,109].map(x=>at(x,34,1,'<path fill="#347d92" stroke="#fff9da" stroke-width="3" d="M0 0h16v18H0zm0 27h16v18H0z"/>')).join('')}
  <path fill="#fff1be" d="M46 22L67 5l21 17v72H46z"/><path fill="#f76748" d="M34 23L67-5l33 28H88L67 7 46 23z"/>
  <path fill="#215d73" d="M54 94V63h26v31z"/><circle cx="67" cy="36" r="14" fill="white" stroke="#365775" stroke-width="3"/><path d="M67 27v10h7" stroke="#365775" stroke-width="3" fill="none"/>`
const pin = `<path d="M0 0C-5-11-32-31-32-52a32 32 0 1 1 64 0C32-31 5-11 0 0" fill="#ffb923" stroke="white" stroke-width="5"/><circle cy="-52" r="13" fill="#fffaf1"/>`
function mapCover(){
  return svg('0 0 480 300',`
    <rect width="480" height="300" fill="#b8e9b6"/>
    <path d="M-30 88L520 327M18 360L238-15" stroke="#eaf6d8" stroke-width="95"/>
    <path d="M-30 88L520 327M18 360L238-15" stroke="#fffdf6" stroke-width="65"/>
    <path d="M-30 88L520 327M18 360L238-15" stroke="#c1cfcc" stroke-width="3" stroke-dasharray="15 13"/>
    ${trees([[70,112,1.2],[121,76,.91],[155,96,.72],[425,153,1.34],[463,167,.88],[240,67,1],[190,283,1.35],[230,304,1.73],[32,215,1.7],[4,236,1.1],[450,47,1.1],[283,291,.74]])}
    ${at(330,47,.93,library)}
    <path d="M46 315L112 204Q129 176 155 188L246 227Q268 236 284 216L315 176" stroke="white" stroke-width="19" fill="none"/>
    <path d="M46 315L112 204Q129 176 155 188L246 227Q268 236 284 216L315 176" stroke="var(--qt-route,#2d77ec)" stroke-linecap="round" stroke-width="10" stroke-dasharray="16 17" fill="none"/>
    <circle cx="315" cy="176" r="11" fill="#2878ff" stroke="#fff" stroke-width="5"/>
    ${at(145,181,1.26,pin)}${tree(390,295,1.4)}
  `)
}
function drawMap(t,state,feedback){
  const ids = feedback?.highlightIds || []
  const numbered = feedback?.kind === 'wrong_order'
  const crosswalk = Array.from({length:6},(_,i)=>`<path d="M${i*12} 0v26" stroke="#fffef4" stroke-width="7"/>`).join('')
  const marker = `<g id="marker" transform="translate(180 470)"><circle r="24" fill="var(--qt-route,#2d77ec)" stroke="white" stroke-width="5"/><path d="M0-15L12 12 0 6-12 12Z" fill="white"/></g>`
  const street = 'M236-5V570M-5 186H810'
  const art = `<rect width="800" height="560" fill="#bde6ac"/>
    <path d="${street}" stroke="#fff6de" stroke-width="152"/>
    <path d="${street}" stroke="#8799a6" stroke-width="84"/>
    <path d="${street}" stroke="#a4b4bf" stroke-width="76"/>
    <path d="M236 0v137m0 109v330M0 186h192m96 0h512" stroke="white" stroke-width="4" stroke-dasharray="20 16"/>
    ${at(206,236,1,crosswalk)}${at(313,156,1,crosswalk,90)}
    ${trees([[35,66,1.35],[89,81,.88],[353,65,1.4],[395,79,.82],[484,60,1],[764,75,1.3],[34,408,.68],[112,416,.8]])}
    ${at(650,9,.69,library)}${at(23,277,.91,park)}${at(12,433,.95,school)}
    <path d="M320 519Q511 480 396 389T480 253" fill="none" stroke="#fff1c8" stroke-width="25"/>
    <ellipse cx="481" cy="411" rx="68" ry="40" fill="#73d1e1" stroke="#edffe5" stroke-width="7"/>
    <path d="M442 407h21m18 12h32m-37-29h15" stroke="#d8fffb" stroke-width="5" stroke-linecap="round"/>
    <g transform="translate(592 300)" fill="none" stroke="#e4fff0" stroke-width="4">
      <rect width="168" height="224" rx="12" fill="#54b895"/><path d="M0 112h168M44 0v42h80V0M44 224v-42h80v42"/><circle cx="84" cy="112" r="32"/>
    </g>
    ${trees([[350,325,1.17],[377,327,.8],[521,328,1.24],[555,342,.82],[351,456,.92],[513,508,1.15],[550,522,1.25],[746,525,.93],[779,516,1.3],[452,541,1]])}
    ${at(193,156,1,crosswalk,90)}${at(206,117,1,crosswalk)}
    <path d="${routePath}" fill="none" stroke="#628fca" stroke-width="6" stroke-linecap="round" stroke-dasharray="4 16"/>
    <path id="trail" d="${routePath}" stroke="var(--qt-route,#2d77ec)" stroke-width="10" stroke-dasharray="810" stroke-dashoffset="810" stroke-linecap="round" fill="none"/>
    <circle cx="650" cy="130" r="12" fill="var(--qt-yellow,#ffca4c)" stroke="#69490c" stroke-width="4"/>
    ${ids.includes('park') ? '<path d="M180 364V270" stroke="#ffb321" stroke-width="26" opacity=".8" stroke-linecap="round"/>' : ''}
    ${[['park',310,1],['crossroad',130,2],...(ids.includes('library')?[['library',130,2]]:[])].map(([key,y,n])=>ids.includes(key)?
      `<circle cx="${key==='library'?575:180}" cy="${y}" r="26" fill="var(--qt-yellow,#ffca4c)" stroke="#714104" stroke-width="4"/><text x="${key==='library'?575:180}" y="${y+11}" text-anchor="middle" font-size="32" font-weight="800" fill="#3d2b17">${numbered?n:'+'}</text>`:
      `<circle cx="${key==='library'?575:180}" cy="${y}" r="8" fill="white" stroke="#4886c6" stroke-width="4"/>`).join('')}
    ${marker}`
  // Подписи HTML сохраняют минимальный кегль на маленьком экране.
  const labels = [['school',10,94],['park',11,66],['crossroad',11,13],['library',81.25,13.6]]
    .map(([key,x,y])=>`<button data-place="${key}" class="${ids.includes(key)?'highlight-place':''}" aria-pressed="${state.place===key}" style="left:${x}%;top:${y}%" lang="kk">${escapeText(t.places[key][0])}</button>`).join('')
  return `<div class="map">${svg('0 0 800 560',art,'От школы иди прямо до парка. На перекрёстке поверни направо и иди до библиотеки.')}${labels}</div>
    <div class="tools"><button data-act="path">${icon('play')}<span>Показать путь</span></button><button data-act="reset" aria-label="Сбросить путь" title="Сбросить путь">${icon('reset')}</button></div>
    <div class="scene-note" aria-live="polite">${state.place ? escapeText(t.places[state.place].join(' — ')) : 'Нажми на рисунок или подпись, чтобы увидеть перевод.'}</div>`
}
function pathPlayer(root){
  let frame
  const trail = root.querySelector('#trail')
  const pin = root.querySelector('#marker')
  const text = root.querySelector('[data-act=path] span')
  function draw(d){
    trail.setAttribute('stroke-dashoffset',810-d)
    pin.setAttribute('transform',`translate(${180+Math.max(0,d-340)} ${470-Math.min(340,d)}) rotate(${d>=340?90:0})`)
  }
  function play(instant=false){
    cancelAnimationFrame(frame)
    text.textContent = 'Повторить путь'
    if(instant || matchMedia('(prefers-reduced-motion: reduce)').matches) return draw(810)
    const start = performance.now()
    function tick(now){
      const elapsed = Math.max(0,now-start)
      const d = elapsed/5 - Math.min(120,Math.max(0,elapsed/5-160)) - Math.min(120,Math.max(0,elapsed/5-460))
      draw(Math.min(d,810))
      if(d<810) frame=requestAnimationFrame(tick)
    }
    tick(start)
  }
  return {play, reset(){ cancelAnimationFrame(frame); draw(0); text.textContent='Показать путь' },
    dispose(){cancelAnimationFrame(frame)}}
}
