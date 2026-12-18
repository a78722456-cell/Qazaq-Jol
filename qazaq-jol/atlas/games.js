// Game state belongs to the signed-in learner. Attempts go through the regular recorder.
let arcade,gameRoot,gameAbort,gameAudio,gamePending=false;
const gameWordTotal=()=>Object.values(arcade.counts).reduce((sum,[left,total])=>sum+total,0);
function stopGameAudio(){
 stopExample();
 if(gameAudio){gameAudio.pause();gameAudio=null}
}
function closeGames(){
 gameAbort?.abort();
 stopGameAudio();
 gameRoot=null;
 gamePending=false;
}
function gameFrame(markup){
 gameAbort?.abort();
 stopGameAudio();
 gameAbort=new AbortController();
 gameRoot.innerHTML=markup+'<p class="gError" role="alert"></p>';
 page.scrollTop=0;
 return gameAbort.signal;
}
function gameError(message){
 const slot=gameRoot?.querySelector('.gError');
 if(slot){slot.textContent=message;slot.scrollIntoView({block:'nearest'})}
}
async function gameAction(data,then){
 if(gamePending||!gameRoot)return;
 const root=gameRoot;
 gamePending=true;
 try{
  const result=await schoolApi('game',data);
  if(root!==gameRoot)return;
  arcade=result;
  then();
 }catch(error){
  if(root===gameRoot)gameError(error.message);
 }finally{if(root===gameRoot)gamePending=false}
}
function openGames(){
 page.innerHTML='<div id="arcade"><p>Загружаем игры…</p><p class="gError" role="alert"></p></div>';
 gameRoot=$('arcade');
 gameAction({},gameHub);
}
function gameTop(title,subtitle=''){
 return `<div class="gTop"><button id="gBack">${ico('left')} Игры</button><h1>${title}</h1><span>${subtitle}</span></div>`;
}
function bindBack(){
 $('gBack').onclick=()=>{if(!gamePending)gameHub()};
}
function gameHub(){
 const {wins,played,races,records,word}=arcade;
 const deck=gameWordTotal();
 const left=Object.values(arcade.counts).reduce((n,[count])=>n+count,0);

 gameFrame(`<div class="gHead"><div><div class="qkicker">QAZAQ JOL · ОЙЫНДАР</div><h1>Во что сыграем?</h1>
 <p>Собирай слова и говори с Жолдасом по-казахски.</p>${soundToggle()}</div>${saiga('card')}</div>
 <div class="gCards">
 <button id="wordCard" class="gCard">
 <span class="gCover letters">${svg('0 0 360 174',`<circle cx="55" cy="42" r="28" fill="#fff6b1"/><path d="M0 128Q75 76 182 123T360 85V180H0" fill="#ffc769"/><path d="M0 158Q120 111 216 144T360 103V180H0" fill="#f9ab4e"/>
 ${['С','Ө','З'].map((letter,i)=>`<g transform="translate(${50+91*i},${44-(i%2)*22}) rotate(${[-10,5,11][i]},38,40)">
 <rect rx="16" y="7" width="78" height="82" fill="${['#18837d','#cd782b','#5b4bae'][i]}"/>
 <rect rx="16" width="78" height="82" fill="${['#24af91','#fff9e5','#8977e4'][i]}"/>
 <text x="39" y="60" text-anchor="middle" font-weight="800" font-size="56" fill="${i===1?'#af622d':'white'}">${letter}</text></g>`).join('')}
 <path fill="white" d="M29 94l5 13 13 5-13 5-5 13-5-13-13-5 13-5zM318 18l4 11 11 4-11 4-4 11-4-11-11-4 11-4z"/>`)}</span>
 <span class="gBody"><small>СЛОВАРЬ · ${deck} СЛОВ</small><b>Сөз тап</b>
 <span>Угадай слово за шесть попыток. Затем придумай с ним фразу.</span>
 <strong>${word&&!word.ended?'Продолжить слово':'Угадать слово'} ${ico('arrow')}</strong></span></button>
 <button id="raceCard" class="gCard"><span class="gCover sprint">${raceCover()}${saiga()}</span>
 <span class="gBody"><small>3D-ЗАБЕГ · 3 ГОРОДА</small><b>Жол жарысы</b>
 <span>Управляй Жолдасом голосом. Обходи преграды и произноси переводы на казахском у ворот.</span>
 <strong>Открыть забег ${ico('arrow')}</strong></span></button></div>
 <div class="gStats"><span><b>${wins} / ${played}</b>Угадано</span><span><b>${left}</b>Новых слов</span>
 <span><b>${arcade.runnerBest||0}</b>Рекорд забега</span></div>
 ${arcade.recent?.length?`<div class="gCollection gPractice"><h2>Мои слова</h2>
 <p>Выбери знакомое слово и запиши с ним новую фразу.</p>
 <div>${arcade.recent.map(([word,meaning],i)=>`<div class="qPracticeWord">${listenButton(word)}<button data-practice="${i}"><b lang="kk">${esc(word)}</b><small>${esc(meaning)}</small>${ico('mic')}</button></div>`).join('')}</div></div>`:''}
 <div class="gCollection"><h2>Мои открытки · ${records.filter(n=>n>=5).length} / 3</h2>
 <p>Дай 5 верных переводов за один забег, чтобы получить открытку города.</p>
 <div>${names.map((name,i)=>`<div class="gStamp ${records[i]>=5?'earned':''}">${art(catalog[i].illustration)}<b>${name}</b><small>${records[i]>=5?'Получено':records[i]+' / 5'}</small></div>`).join('')}</div></div>
 ${races||played?'<p class="gNote">Можно закончить здесь. Прогресс уже сохранён.</p>':''}`);
 $('wordCard').onclick=()=>word&&!word.ended?wordBoard():chooseSize();
 $('raceCard').onclick=raceMenu;
 for(const b of gameRoot.querySelectorAll('[data-practice]'))b.onclick=()=>speakWord(arcade.recent[Number(b.dataset.practice)][0]);
}
function chooseSize(){
 gameFrame(`${gameTop('Сөз тап')}<div class="gChoose"><h2>Сколько букв?</h2><p>Под каждой длиной указано, сколько слов ещё не выпадало.</p>
 <div class="gLengths">${Object.entries(arcade.counts).map(([size,[left,total]])=>`<button data-size="${size}"><b>${size}</b><small>${left?left+' из '+total:'Новый круг'}</small></button>`).join('')}</div>
 <p>Вводи казахские слова. Если не знаешь, с чего начать, открой «Идеи для хода».</p>
 <div id="gReset"></div></div>`);
 bindBack();
 for(const b of gameRoot.querySelectorAll('[data-size]'))b.onclick=()=>{
  const size=Number(b.dataset.size);
  if(arcade.counts[size][0])gameAction({action:'new',size},wordBoard);
  else{
   $('gReset').innerHTML=`<p>Все слова длиной ${size} уже встречались. Разрешить повторы только для этой длины?</p><button class="primary">Начать новый круг</button>`;
   $('gReset').querySelector('button').onclick=()=>gameAction({action:'new',size,reset:true},wordBoard);
  }
 };
}
const gameKeys=['ӘҒҚҢӨҰҮҺІ','ЙЦУКЕНГШЩЗХ','ФЫВАПРОЛДЖЭ','ЯЧСМИТЬБЮ','ЁЪ'];
function wordBoard(){
 const w=arcade.word,used={},size=w.size;
 let entry='';
 const tiles=Array.from({length:6},(_,i)=>{
  const guess=w.guesses[i]||'';
  return `<div class="gLine" ${i===w.guesses.length&&!w.ended?'id="gTyping"':''}>${Array.from({length:size},(_,j)=>{
   const c=guess[j]?.toUpperCase()||'';
   const state=w.colours[i]?.[j];
   if(c)used[c]=Math.max(used[c]??0,state);
   return `<span class="tile" ${c?'data-state="'+state+'" aria-label="'+c+' · '+['нет','другое место','точно'][state]+'"':''}>${c}</span>`;
  }).join('')}</div>`;
 }).join('');
 const signal=gameFrame(`${gameTop('Сөз тап',Math.min(w.guesses.length+1,6)+' / 6')}
 <div class="gWord">
 <section class="gPuzzle"><p class="gTheme">${esc(w.topic)}</p>
 <div id="gBoard" style="--size:${size}">${tiles}</div>
 <div class="gLegend"><span>✓ На месте</span><span>↔ В другом месте</span><span>× Нет</span></div></section>
 ${w.ended?`<section class="gEnd">${saiga('card')}<small>${w.won?'Жарайсың! · Угадано':'Теперь ты знаешь слово'}</small>
 <h2 lang="kk">${esc(w.answer)}</h2>${voiceTools(w.answer,'Послушать слово')}<p>${esc(w.meaning)}</p><p>Произнеси слово и составь с ним своё предложение.</p>
 <button class="primary" id="gSay">${ico('mic')} Сказать фразу</button>
 <button id="gNext">Другое слово ${ico('arrow')}</button></section>`:
 `<section class="gPlay"><div class="gHints"><button id="gHint" ${w.hint===2?'disabled':''}>${w.hint===0?'Подсказка':w.hint===1?'Первая буква':'Подсказки открыты'}</button><button id="gReveal">Узнать ответ</button></div>
 <p id="gMessage" role="status">${w.hint?esc(w.meaning)+(w.first?' · '+w.first.toUpperCase()+'…':''):'Введи слово из '+size+' букв'}</p>
 <div id="gKeyboard">${gameKeys.map((row,i)=>`<div>${[...row].map(c=>`<button data-key="${c}" ${c in used?'data-state="'+used[c]+'"':''}>${c}</button>`).join('')}
 ${i===4?'<button data-key="Backspace" aria-label="Стереть букву">⌫</button><button data-key="Enter">Проверить</button>':''}</div>`).join('')}</div>
 <details class="gIdeas"><summary>Идеи для хода</summary>${w.suggestions.map(word=>`<span class="qIdea"><button data-fill="${word}">${word}</button>${listenButton(word)}</span>`).join('')}</details></section>`}</div>`);
 bindBack();
 if(w.ended){
  $('gNext').onclick=chooseSize;
  $('gSay').onclick=()=>speakWord(w.answer);
  return;
 }
 const message=$('gMessage');
 const send=(action,more={})=>gameAction({action,id:w.id,...more},()=>{
  wordBoard();
  cartoon(arcade.word.won?'win':action==='guess'?'pop':action==='hint'?'hint':'open',true);
 });
 function keypress(c){
  if(gamePending||modal.open)return;
  gameRoot.querySelector('.gError').textContent='';
  if(c==='Enter'){
   if(entry.length!==size){cartoon('again');message.textContent='Заполни все клетки.';return}
   send('guess',{guess:entry});return;
  }
  cartoon(c==='Backspace'?'back':'select');
  if(c==='Backspace')entry=entry.slice(0,-1);
  else if(entry.length<size&&gameKeys.some(line=>line.includes(c)))entry+=c;
  [...$('gTyping').children].forEach((cell,i)=>cell.textContent=entry[i]||'');
 }
 for(const btn of gameRoot.querySelectorAll('[data-key]'))btn.onclick=()=>keypress(btn.dataset.key);
 for(const btn of gameRoot.querySelectorAll('[data-fill]'))btn.onclick=()=>{
  entry='';for(const c of btn.dataset.fill.toUpperCase())keypress(c);
  btn.closest('details').open=false;
 };
 document.addEventListener('keydown',e=>{
  if(modal.open||e.ctrlKey||e.altKey||e.metaKey)return;
  const c=e.key.length===1?e.key.toUpperCase():e.key;
  if(e.target.closest('[data-say]')&&c==='Enter')return;
  if(c==='Enter'&&e.target.closest('#gBack,#gHint,#gReveal,summary,[data-fill]'))return;
  if(c==='Enter'||c==='Backspace'||c.length===1&&gameKeys.some(row=>row.includes(c))){
   e.preventDefault();keypress(c);
  }
 },{signal});
 $('gHint').onclick=()=>send('hint');
 $('gReveal').onclick=()=>{
  const b=$('gReveal');
  if(b.dataset.confirm)return send('reveal');
  b.dataset.confirm='1';b.textContent='Да, открыть';
  message.textContent='Раунд закончится. Открыть слово?';
 };
}
function speakWord(word){
 playSpeech('Сөз тап · '+word,'«'+word+'» сөзімен сөйлем құра.',word);
}
function playSpeech(title,question,example){
 stopGameAudio();
 const word=title.startsWith('Сөз тап');
 showSpeakingTask({id:'game',k:null,title,question,example,autoTask:word?'word':'speech',
  ru:word?'Составь предложение с этим словом.':'Скажи фразу по-казахски и добавь деталь от себя.',
  prompt:'',meaning:'',clues:[],gameWord:word});
}
