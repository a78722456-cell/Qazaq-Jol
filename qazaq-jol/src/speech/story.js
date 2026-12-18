// Все сцены рисуются в одной системе 300 × 200.
function boy(action){
  const shut = action==='wash'||action==='wake'
  const head = `
    <rect x="-11" y="24" width="22" height="25" rx="9" fill="#df8754"/>
    <ellipse cy="-4" rx="44" ry="39" fill="#392c36"/>
    <path fill="#ffb87c" d="M-38 3Q-54-4-49 11Q-47 19-36 18C-28 50 28 50 36 18Q47 19 49 11Q54-4 38 3V-19H-38Z"/>
    <path fill="#392c36" d="M-38 5Q-60-18-43-34L-51-40Q-36-39-24-46T0-49L-2-57Q8-54 16-46Q42-48 46-25L52-27Q53-9 37 4L26-21Q17-10-7-11L-2-20Q-12-10-32-11Z"/>
    <path d="M-34-30q17-13 33-10" fill="none" stroke="#59414a" stroke-width="6" stroke-linecap="round"/>
    ${[-1,1].map(d=>`<g transform="scale(${d} 1)">
      <path d="M12-3q5-3 10 0" stroke="#492e30" stroke-width="3" fill="none" stroke-linecap="round"/>
      ${shut?'<path d="M11 7q6 6 12 0" stroke="#392c36" fill="none" stroke-width="3" stroke-linecap="round"/>':'<ellipse cx="17" cy="7" rx="3.5" ry="5" fill="#392c36"/>'}
      <ellipse cx="26" cy="17" rx="7" ry="4" fill="#f7926c"/></g>`).join('')}
    <path d="M-6 22q6 6 12 0" fill="none" stroke="#a44a37" stroke-width="3" stroke-linecap="round"/>`
  const hand = '<circle r="12" fill="#ffb87c"/>'
  const sleeve = (path)=>`<path d="${path}" stroke="#089793" stroke-width="24" stroke-linecap="round" fill="none"/>`
  return `
    ${action==='go' ? '<rect x="-56" y="45" width="43" height="76" rx="12" fill="#315caa"/><path d="M-26 111l-22 52M10 111l31 45" stroke="#343950" stroke-width="22"/><path d="M-55 165h20m73-5 16-7" stroke="#ff7d4e" stroke-width="14" stroke-linecap="round"/>':''}
    <path d="M-43 123L-38 61Q-38 39 0 39T38 61L43 123" fill="#11ada3"/>
    <path d="M-14 42Q0 65 14 42" stroke="#087379" stroke-width="6" fill="none"/>
    ${action==='wake'?sleeve('M-32 63L-61 38-71-7M32 63L63 38 69-13')+at(-73,-21,1,hand)+at(70,-27,1,hand):''}
    ${at(0,0,1,head,action==='wake'?-10:0)}
    ${action==='wash'?sleeve('M-27 57L-43 77-33 36M27 57L43 77 33 36')+at(-30,22,1.2,hand)+at(30,22,1.2,hand):''}
    ${action==='eat'?sleeve('M-29 59L-46 84-68 63M32 63L61 94')+at(-69,54,1,hand)+at(62,97,1,hand):''}
    ${action==='go'?sleeve('M-31 60L-54 93M30 59L55 78 77 46')+at(-59,105,1,hand)+at(82,33,1,hand)+'<path d="M-27 49l9 52" stroke="#315caa" stroke-width="11"/>':''}`
}
function storyArt(id){
  const windowArt = `<rect x="12" y="10" width="95" height="121" rx="4" fill="#97dbf2" stroke="#fff8e5" stroke-width="8"/>
    <circle cx="79" cy="47" r="16" fill="#ffcf45"/><path d="M59 8v124M10 75h99" stroke="#fff8e5" stroke-width="7"/>`
  switch (id) {
    case 'wake':return `<rect width="300" height="200" fill="#ffc997"/>${windowArt}
      <rect x="72" y="85" width="220" height="120" rx="18" fill="#c87d54"/>
      <rect x="91" y="106" width="179" height="83" rx="24" fill="#fffbf0"/>
      ${at(182,86,.93,boy(id))}
      <path d="M68 152Q97 132 168 152T300 151V200H68Z" fill="#6997ed"/>
      <path d="M76 169Q107 149 168 169T300 168" fill="none" stroke="#95bafa" stroke-width="10"/>
      <rect y="165" width="80" height="35" fill="#b66b46"/><circle cx="39" cy="140" r="22" fill="white" stroke="#ed6153" stroke-width="7"/>
      <path d="M39 124v16l-7 9" stroke="#343950" stroke-width="4"/>`
    case 'wash':return `<rect width="300" height="200" fill="#a7e3df"/>
      <path d="M0 50h300M0 100h300M0 150h300M50 0v200M100 0v200M150 0v200M200 0v200M250 0v200" stroke="#d6f5ea" stroke-width="3"/>
      <rect x="69" y="6" width="173" height="182" rx="65" fill="#d8f4fb" stroke="#fff" stroke-width="6"/>
      ${at(155,78,.98,boy(id))}
      ${at(120,101,1,'<path fill="#ffcc92" d="M-10 1v-12a3 3 0 0 1 6 0v6l2-10a3 3 0 0 1 6 1L2 0z"/>')+at(190,101,1,'<path fill="#ffcc92" d="M-10 1v-12a3 3 0 0 1 6 0v6l2-10a3 3 0 0 1 6 1L2 0z"/>')}
      ${[[94,77],[88,112],[207,62],[217,99],[113,46],[129,130],[184,121]].map(([x,y])=>at(x,y,.8,'<path d="M0-10Q13 8 0 9Q-13 8 0-10" fill="#54c1fa" stroke="white" stroke-width="2"/>')).join('')}
      <path d="M24 167h253q-10 40-50 40H74q-40 0-50-40" fill="white"/>
      <path d="M52 166v-32q0-25 27-21l11 2" stroke="#5891a7" stroke-width="13" fill="none"/>
      <path d="M91 120v47" stroke="#70d8fb" stroke-width="7"/>
      <rect x="245" y="124" width="27" height="42" rx="7" fill="#ff9773"/><path d="M259 124v-10h-11" stroke="#2e8e94" stroke-width="6" fill="none"/>`
    case 'eat':return `<rect width="300" height="200" fill="#ffe1a5"/>${windowArt}
      <path d="M218 75h82" stroke="#cb8052" stroke-width="9"/><path fill="#ff885c" d="M245 48h31l-5 23h-21Z"/>
      ${at(261,39,.52,'<path fill="#4ea66d" d="M0 22Q-47 20-44-19Q-5-16 0 10Q3-32 37-38Q41 1 0 22"/>')}
      ${at(153,73,.97,boy(id))}
      <rect y="158" width="300" height="42" fill="#e29a64"/>
      <path d="M79 131l53 35" stroke="#657f93" stroke-width="6" stroke-linecap="round"/>
      <ellipse cx="154" cy="165" rx="55" ry="10" fill="#ffecb6"/>
      <path d="M99 164h110q-5 34-55 32t-55-32" fill="#fff"/>
      <circle cx="259" cy="166" r="14" fill="none" stroke="#ef6045" stroke-width="7"/><rect x="220" y="141" width="39" height="45" rx="6" fill="#ff764a"/>
      <path d="M236 132q-8-8 1-15t0-16" stroke="#fff" stroke-width="4" fill="none"/>`
    case 'go':return `<rect width="300" height="200" fill="#a5dff4"/><circle cx="256" cy="35" r="21" fill="#ffdb56"/>
      <rect y="126" width="300" height="74" fill="#a3d780"/><path d="M205 125l87 75H29" fill="#fff0c5"/>
      ${at(162,52,.84,school)}${trees([[35,110,1.3],[294,125,1],[152,120,.72]])}
      ${at(98,62,.74,boy(id))}`
  }
}
function storyCover(){
  return svg('0 0 480 300',`<rect width="480" height="300" fill="#b8d8ff"/>
    <circle cx="218" cy="166" r="153" fill="#d3e8ff"/>
    <path d="M0 217Q111 177 234 229T480 188V300H0" fill="#a1c7fc"/>
    ${at(399,52,1.3,spark)}${at(95,229,.9,spark)}${at(354,260,.75,spark)}
    ${[['wake',104,116,-14],['go',370,112,13],['eat',235,195,-3]].map(([id,x,y,a],i)=>at(x,y,i===2?.68:.55,
      '<rect x="-161" y="-99" width="328" height="245" rx="18" fill="#345579" opacity=".18"/><rect x="-164" y="-114" width="328" height="244" rx="18" fill="#fffcf3"/>'+at(-150,-100,1,storyArt(id)),a)).join('')}
    ${at(234,123,1,'<path d="M-27-5l54-7 2 17-54 7" fill="#ffbf4b" opacity=".92"/>')}`)
}
function shuffled(order){
  const list = [...order]
  for(let i=list.length-1;i>0;i--){
    const j = Math.floor(Math.random()*(i+1))
    ;[list[i],list[j]]=[list[j],list[i]]
  }
  if(list.join()===order.join()) list.push(list.shift())
  return list
}
function drawStory(t,state,feedback){
  const cards = state.order.map((id,i)=>{
    const [time,action] = t.events[id]
    const move = (delta,title,key)=>`<button data-move="${delta}" aria-label="${title} — ${time}" ${state.locked||!state.order[i+delta]?'disabled':''}>${icon(key)}</button>`
    return `<div class="event ${feedback?.highlightIds.includes(id)?'marked':''}" data-index="${i}">
      <button class="pic" aria-label="${i+1}. ${time}. ${escapeText(action)}" aria-pressed="${i===state.chosen}" ${state.locked?'disabled':''}>
        ${svg('0 0 300 200',storyArt(id))}<b>${time}</b></button>
      <div>${move(-1,'Назад','back')}<strong>${i+1}</strong>${move(1,'Вперёд','arrow')}</div>
    </div>`
  }).join('')
  return `<div class="events">${cards}</div>${state.locked?'':`
    <div class="tools"><button data-act="check">${icon('check')}Проверить порядок</button><button data-act="shuffle" title="Перемешать" aria-label="Перемешать">${icon('shuffle')}<span>Перемешать</span></button></div>
    <div class="scene-note" aria-live="polite">${state.note || 'Нажми на две картинки, чтобы поменять их местами.'}</div>`}`
}
