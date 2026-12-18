const earIcon='<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8M19 5q7 7 0 14"/></svg>';
function listenButton(text,label='',slow=false){
 if(!qjAudio.available(text))return '';
 const title=(slow?'Медленно':'Послушать')+' · '+text;
 return '<button type="button" class="qListen" data-say="'+esc(text)+'" '+(slow?'data-slow ':'')+'aria-label="'+esc(title)+'" title="'+esc(title)+'">'+earIcon+esc(label)+'</button>';
}
function voicedText(text){
 return String(text||'').split(/([а-яёәғқңөұүһі]+)/iu).map((w,i)=>i%2&&qjAudio.available(w)?
  '<button type="button" class="qToken" lang="kk" data-say="'+esc(w)+'" aria-label="Послушать · '+esc(w)+'">'+esc(w)+'</button>':esc(w)).join('');
}
function voiceTools(text,label){
 if(!qjAudio.available(text))return '';
 return '<div class="qVoiceTools">'+listenButton(text,label)+listenButton(text,'Медленнее',true)+'</div>';
}
function soundToggle(){
 return '<button type="button" class="qSound" data-effects aria-pressed="'+qjAudio.enabled+'">'+earIcon+'<span>'+(qjAudio.enabled?'Звуки включены':'Звуки выключены')+'</span></button>';
}
function stopExample(){
 if(qjAudio.speaking)qjAudio.stop();
}
function enableExample(task){
 const model=$('example').querySelector('.model');
 if(task.example&&!task.gameWord)model.insertAdjacentHTML('beforeend',voiceTools(task.example,'Послушать пример'));
}
function soundSettingSync(){
 for(const b of document.querySelectorAll('[data-effects]')){
  b.setAttribute('aria-pressed',String(qjAudio.enabled));
  b.querySelector('span').textContent=qjAudio.enabled?'Звуки включены':'Звуки выключены';
 }
}
window.addEventListener('qj-effects',soundSettingSync);
const playingMedia=new Set();
document.addEventListener('play',e=>{
 if(e.target instanceof HTMLMediaElement){qjAudio.stop();playingMedia.add(e.target)}
},true);
document.addEventListener('pause',e=>playingMedia.delete(e.target),true);
function cartoon(cue,force=false){
 if(!session&&![...playingMedia].some(p=>!p.paused))qjAudio.play(cue,force);
}
document.addEventListener('click',async event=>{
 const button=event.target.closest('button,summary,[data-say]');
 if(!button||button.disabled)return;
 if(button.hasAttribute('data-effects')){
  qjAudio.setEnabled(!qjAudio.enabled);cartoon('switch',true);return;
 }
 if(button.hasAttribute('data-say')){
  if(session||saving)return;
  const repeat=button.classList.contains('qPlaying');
  stopExample();
  if(repeat)return;
  for(const player of playingMedia)player.pause();
  const request=Symbol();
  button.playRequest=request;
  button.classList.add('qPlaying');
  button.setAttribute('aria-pressed','true');
  const status=await qjAudio.speak(button.dataset.say,button.hasAttribute('data-slow'));
  if(request!==button.playRequest)return;
  button.classList.remove('qPlaying');button.setAttribute('aria-pressed','false');
  if(status==='error'&&button.isConnected){
   const msg=document.createElement('small');
   msg.className='qAudioError';msg.role='status';msg.textContent='Аудио недоступно. Попробуй ещё раз.';
   button.after(msg);setTimeout(()=>msg.remove(),3600);
  }
  return;
 }
 if(button.closest('#booth,#gKeyboard,[data-fill]')||session)return;
 if(button.closest('[data-tab],#close,#gBack,#gNext,#readDone,#reread,#raceCard,#wordCard,#logout'))stopExample();
 const cue=button.matches('[data-tab]')?'pop':button.matches('#close,#gBack,#logout')?'back':
  button.matches('#gHint')?'hint':button.matches('#zoomIn,#zoomOut,#center')?'select':
  button.matches('summary,[data-talk],#speak,#tryLesson,#raceCard,#wordCard,[data-size]')?'open':'tap';
 cartoon(cue);
},true);
function wordLibrary(){
 return '<details class="qLibrary"><summary>'+earIcon+' Словарь с озвучкой <small>'+qjAudio.words.length+' слов</small></summary>'+
  '<input type="search" placeholder="Например, кітап или книга" aria-label="Найти слово на казахском или русском">'+
  '<div class="qMatches"></div></details>';
}
function bindLibrary(){
 const box=page.querySelector('.qLibrary');
 if(!box)return;
 const input=box.querySelector('input'),list=box.querySelector('.qMatches');
 function refresh(){
  const query=input.value.trim().toLowerCase();
  const rows=qjAudio.words.filter(([w,m])=>w.includes(query)||m.toLowerCase().includes(query))
   .sort(([a],[b])=>Number(b.startsWith(query))-Number(a.startsWith(query)));
  list.innerHTML=rows.length?'':'<p>Слово не найдено. Попробуй его начало.</p>';
  list.scrollTop=0;
  let next=0;
  function more(){
   const batch=rows.slice(next,next+40);
   next+=batch.length;
   list.insertAdjacentHTML('beforeend',batch.map(([word,meaning])=>'<div><div><b lang="kk">'+esc(word)+'</b><small>'+esc(meaning)+'</small></div>'+
    listenButton(word)+listenButton(word,'0,76×',true)+'</div>').join(''));
   list.onscroll=next===rows.length?null:()=>{
    if(list.scrollTop+list.clientHeight>=list.scrollHeight-250)more();
   };
  }
  more();
 }
 input.oninput=refresh;
 box.ontoggle=()=>{if(!box.open)stopExample();else if(!list.children.length)refresh()};
}
