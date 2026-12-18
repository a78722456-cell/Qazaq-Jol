const starArt = `<path d="M0-33Q4-33 6-28L14-12 32-9Q40-8 34-1L21 12 24 30Q25 37 18 34L0 25-18 34Q-25 37-24 30L-21 12-34-1Q-40-8-32-9L-14-12-6-28Q-4-33 0-33" fill="#ffce32" stroke="#fff1ad" stroke-width="4"/>
  <path d="M0-24L10-6 27-4 14 10 17 26 0 18-17 26-14 10-27-4-10-6Z" fill="none" stroke="#df8718" stroke-width="2" stroke-dasharray="4 4"/>`
const book = `<rect x="-54" y="-69" width="108" height="138" rx="9" fill="#9a4437"/>
  <rect x="-51" y="-66" width="103" height="130" rx="8" fill="#fff8cf"/>
  <rect x="-54" y="-76" width="105" height="134" rx="7" fill="#f36d4a"/>
  <path d="M-41-76V58" stroke="#c44b35" stroke-width="5"/>
  <path d="M-26-46H34M-26-34H20" stroke="#fff2b8" stroke-width="5"/>
  <path d="M-24 34L-4-7 10 17 20 0 38 34Z" fill="#ffd361"/>`
const notebook = `<rect x="-48" y="-63" width="96" height="133" rx="7" fill="#147f80"/>
  <rect x="-48" y="-70" width="96" height="134" rx="7" fill="#41c8b4"/>
  <rect x="-22" y="-45" width="56" height="36" rx="4" fill="#fffbea"/>
  <path d="M-14-32H26M-14-22H26" stroke="#78a4a9" stroke-width="3"/>
  <path d="M-46-60V60" stroke="#f3fffb" stroke-width="17" stroke-dasharray="4 9"/>`
function backpack(open,highlight){
  return `
    <ellipse cy="145" rx="153" ry="18" fill="#985331" opacity=".18"/>
    <g stroke="#163f82" fill="none"><path d="M-36-97v-24q0-34 36-34t36 34v24" stroke-width="17"/>
      <path d="M-79-76Q-172-97-138 74Q-129 130-87 121M79-76Q172-97 138 74Q129 130 87 121" stroke-width="24"/>
    </g>
    <path d="M-105-6Q-109-134 0-134T105-6V111Q105 145 72 145H-72Q-105 145-105 111Z" fill="#164d9c"/>
    <path d="M-102-5Q-104-130 0-130T102-5V99Q102 133 70 133H-70Q-102 133-102 99Z" fill="#2979db"/>
    <path d="M-96-26Q-92-127 0-127T96-26Q-24-84-96-26" fill="#4ea4f8"/>
    <path d="M-83-4Q-83-105 0-105T83-4" stroke="#133b7e" stroke-width="9" fill="${open?'#112e5e':'none'}"/>
    <path d="M-83-4Q-83-105 0-105T83-4" stroke="#a0cbfd" stroke-width="2" stroke-dasharray="3 4" fill="none"/>
    ${open?at(-53,-103,.95,book,-14)+at(53,-100,.94,notebook,11)+'<path d="M-86-32Q0-5 86-32V14H-86Z" fill="#408ef0"/><path d="M-86-32Q0-5 86-32" stroke="#15366b" stroke-width="6" fill="none"/>':''}
    ${at(open?82:52,open?-19:-83,1,'<rect x="-6" y="-5" width="12" height="32" rx="5" fill="#ffc73b" stroke="#805635" stroke-width="2"/><rect x="-2" y="13" width="4" height="9" rx="2" fill="#7c572a"/>',-12)}
    ${[-1,1].map(sign=>`<g transform="scale(${sign} 1)"><path fill="#1b59ac" d="M99 21h33v81q0 19-30 19z"/><rect x="99" y="17" width="36" height="13" rx="4" fill="#599ff2"/><path d="M100 41l31 46m-31 0 31-46" stroke="#377bce" stroke-width="3"/></g>`).join('')}
    <rect x="-83" y="2" width="166" height="121" rx="28" fill="#144b9b"/>
    <rect x="-83" y="-5" width="166" height="118" rx="26" fill="#489afa"/>
    <rect x="-83" y="16" width="166" height="98" rx="20" fill="#2e80ed"/>
    <path d="M-82 22H82" stroke="#133c75" stroke-width="7"/><path d="M-80 22H80" stroke="#96d9ff" stroke-width="2" stroke-dasharray="3 4"/>
    <rect x="-63" y="21" width="11" height="28" rx="4" fill="#ffbd28"/>
    ${highlight?'<circle cy="67" r="44" fill="#fff1ad" stroke="#ab561e" stroke-dasharray="6 4" stroke-width="4"/>':''}
    ${at(0,67,.93,starArt)}`
}
const bagBg = `<rect width="480" height="300" fill="#ffe29a"/>
  <path d="M0 210Q106 104 226 213T480 119V300H0" fill="#ffd275"/>
  <circle cx="245" cy="147" r="130" fill="#ffebaf"/>
  ${at(104,104,1.05,spark)}${at(386,190,1.16,spark)}${at(362,215,.6,spark)}${at(134,222,.61,spark)}
  <path d="M357 65l10-18m1 33 20-9M99 182l-16-5" fill="none" stroke="#f29c30" stroke-width="7" stroke-linecap="round"/>`
function bagCover(){
  return svg('0 0 480 300',bagBg+at(240,149,.86,backpack(false,false),-9))
}
function drawBag(t,state,feedback){
  const {open,detail,translated} = state
  const item = {star:[starArt,2.7,1],book:[book,1.4,2],notebook:[notebook,1.4,3]}[detail]
  const spot = (key,idx)=>`<button class="spot ${key}" data-item="${key}" aria-label="Рассмотреть — ${escapeText(t.words[idx][0])}" aria-pressed="${detail===key}"><span aria-hidden="true">+</span></button>`
  const caption = pair=>escapeText(translated?pair.join(' — '):pair[0])
  return `<div class="bag-top" lang="kk">${caption(t.caption)}</div>
    <div class="bag">
      ${svg('0 0 480 300',bagBg+at(240,open?169:147,open?.71:.84,backpack(open,feedback?.highlightIds.includes('star'))),t.alt)}
      ${spot('star',1)}${open ? spot('book',2)+spot('notebook',3) : ''}
      ${item ? `<button class="detail" data-act="close-detail" aria-label="Закрыть крупный план">
        ${svg('0 0 260 260',at(130,130,item[1],item[0]))}
        <strong>${escapeText(t.words[item[2]].join(' — '))}</strong>${icon('close')}</button>` : ''}
    </div>
    <div class="tools"><button data-act="open-bag" aria-expanded="${open}">${icon('bag')}${open?'Закрыть':'Открыть'} рюкзак</button></div>
    <div class="cues" lang="kk">${t.cues.map(pair=>'<span>'+caption(pair)+'</span>').join('')}</div>`
}
