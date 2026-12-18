const keys=['astana','almata','atyrau'], names=['Астана','Алматы','Атырау'];
const stops=keys.flatMap((key,c)=>data[key].map((place,i)=>({...place,c,i})));
const $=id=>document.getElementById(id);
const esc=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
let studentId='local';
try{studentId=localStorage.getItem('qazaqJol.student')||'local'}catch{}
const schoolMode=document.documentElement.hasAttribute('data-school');
if(schoolMode)studentId=sessionStorage.getItem('qjUser')||'guest';
const suffix=schoolMode?'.school.'+studentId:studentId==='local'?'':'.'+studentId;
const key='qazaqJol.atlas.v1'+suffix;
function read(){try{return Math.min(stops.length,Math.max(0,parseInt(localStorage.getItem(key),10)||0))}catch{return 0}}
let saving=false;
/*JOURNEY*/
function motionSetting(){
 document.documentElement.classList.toggle('quiet-motion',prefs.reduced);
}
motionSetting();
$('close').onclick=()=>modal.close();
modal.oncancel=e=>{if(saving)e.preventDefault()};
let releaseMeter;
function attachMeter(stream){
 if(!window.AudioContext||prefs.reduced||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const bars=[...$('meter').children];
 let context,frame;
 try{
  context=new AudioContext();
  const analyser=context.createAnalyser();
  analyser.fftSize=256;
  const input=context.createMediaStreamSource(stream);
  input.connect(analyser);
  const spectrum=new Uint8Array(analyser.frequencyBinCount);
  function paint(){
   analyser.getByteFrequencyData(spectrum);
   bars.forEach((bar,i)=>{
    const level=spectrum[1+Math.abs(8-i)*2]/255;
    bar.style.transform='scaleY('+(.12+.88*level)+')';
   });
   frame=requestAnimationFrame(paint);
  }
  $('meter').classList.add('measured');
  paint();
  releaseMeter=()=>{
   cancelAnimationFrame(frame);
   input.disconnect();
   context.close();
   releaseMeter=null;
  };
 }catch{context?.close()}
}
function clearMedia(){
 cancelPreview?.();
 cancelPreview=null;
 releaseMeter?.();
 session?.dispose();
 session=null;
 modal.querySelector('audio')?.pause();
 if(url)URL.revokeObjectURL(url);
 url=null;
}
modal.onclose=()=>{
 if(modal.open)return;
 clearMedia();
 stopExample();
 $('lesson').replaceChildren();
};
function speakLesson(lesson){
 const {k,s}=lesson;
 const {target,prompt,clues,example}=lesson;
 const topic=Boolean(lesson.id);
 const heading=topic?lesson.title:s.practice?s.name_ru:s.route_to_next?'Объясни дорогу':'Расскажи о прогулке';
 const label=lesson.trial?'Пробный урок · Жолдас':lesson.assignmentId?'Домашнее задание':lesson.id==='game'?'Игры · Устная практика':topic?'Разговор · Устная практика':names[s.c]+' · Остановка '+(s.i+1);
 const coach=topic?'<b lang="kk">'+voicedText(lesson.question)+'</b><span>'+esc(lesson.ru)+'</span>':
  s.practice?'<b lang="kk">'+voicedText(s.name_kz)+'</b>':'<small>'+esc(s.route_to_next?s.name_ru:'Финиш')+'</small><b>'+(s.route_to_next?'→ ':'')+esc(target)+'</b>';
 $('lesson').innerHTML='<small class="location">'+esc(label)+'</small>'+
  '<h2 id="lesson-title" tabindex="-1">'+esc(heading)+'</h2>'+
  '<div class="coach">'+saiga('card')+'<div>'+coach+'</div>'+listenButton(lesson.gameWord?example:topic?lesson.question:s.name_kz)+'</div>'+
  (lesson.autoTask==='route'&&schoolMode?routePicture:'')+
  (prompt?'<p class="scenario">'+esc(prompt)+'</p>':'')+
  (lesson.source?'<section id="passage"><p class="read-story" lang="kk">'+voicedText(lesson.source)+'</p>'+voiceTools(lesson.source,'Послушать текст')+'<button class="primary" id="readDone">Я прочитал · Перейти к ответу</button></section>':'')+
  (clues.length?'<ol class="landmarks">'+clues.map(label=>'<li>'+esc(label)+'</li>').join('')+'</ol>':'')+
  '<details id="example"><summary>Как сказать по-казахски?</summary><div class="model"><strong lang="kk">'+voicedText(example)+'</strong>'+
  '<span>'+esc(lesson.meaning)+'</span></div></details>'+
  '<section id="booth"><p id="guide" aria-live="polite"></p><button id="mic" aria-label="Начать запись">'+ico('mic')+'</button>'+
  '<div id="meter" hidden aria-hidden="true">'+Array.from({length:17},(_,i)=>'<i style="--beat:'+i+'"></i>').join('')+'</div>'+
  '<b id="clock"></b><p id="msg" role="status"></p><audio hidden controls></audio>'+
  (localSpeech?'<label id="pickFile">Выбрать аудиофайл<input type="file" accept="audio/*,.mp4,.webm" id="voiceFile"></label>'+
  '<div id="asrPreview" hidden><label for="heard">Расшифровка</label><textarea id="heard" maxlength="1500" lang="kk" spellcheck="false" rows="3" placeholder="Что прозвучало в записи?"></textarea>'+
  '<small id="asrInfo" role="status"></small><div id="autoTip" hidden aria-live="polite"></div></div>':'')+
  '<button class="primary" id="submitVoice" hidden>Передать на проверку</button>'+
  '<small id="storageNote">'+(schoolMode?(lesson.assignmentId?'Ответ увидит учитель, выдавший задание.':schoolData.classes.length?'Ответ сохранится в дневнике. Его увидят учителя твоих классов.':'Запись и оценка сохранятся в твоём дневнике.'):'Запись увидит учитель в этом браузере.')+'</small></section>';
 $('example').open=prefs.translate&&!lesson.trial&&!lesson.source;
 enableExample(lesson);
 const booth=$('booth'),mic=$('mic'),audio=booth.querySelector('audio'),submit=$('submitVoice');
 const previewer=localSpeech?previewVoice(booth,lesson):null;
 let recording=null;
 const id=crypto.randomUUID();
 function state(mode,message=''){
  booth.dataset.mode=mode;
  const pending=mode==='pending',live=mode==='live',preview=mode==='preview';
  $('guide').textContent={
   idle:'Нажми на микрофон и ответь по-казахски. У тебя минута.',
   pending:'Разреши доступ к микрофону в браузере.',
   live:'Говори. Когда закончишь, нажми на квадрат.',
   preview:localSpeech?'Прослушай запись и проверь расшифровку.':'Прослушай запись. Всё получилось? Передай ответ учителю.',
   loading:'Читаем аудиофайл…',
   saving:'Сохраняем ответ…'
  }[mode];
  $('msg').textContent=message;
  $('meter').hidden=!live;
  $('storageNote').hidden=live||pending;
  $('clock').textContent=live?'00:00 / 01:00':preview?clock(recording.durationMs):'';
  mic.disabled=pending||saving||mode==='loading';
  if(localSpeech){
   $('pickFile').hidden=mode!=='idle'&&!preview;
   $('asrPreview').hidden=!preview;
  }
  mic.setAttribute('aria-label',live?'Остановить запись':preview?'Записать ещё раз':'Начать запись');
  mic.innerHTML=live?'<span class="square"></span>':preview?'Записать ещё раз':ico('mic');
  audio.hidden=!preview;
  submit.hidden=!preview;
  submit.disabled=saving;
  $('example').hidden=!example||preview||saving||!!lesson.source||!!lesson.gameWord;
  if($('reread'))$('reread').hidden=live||pending||saving;
  for(const b of $('lesson').querySelectorAll('[data-say]'))b.disabled=live||pending||saving;
  if(live||pending||saving)qjAudio.stop();
 }
 state('idle');
 if(lesson.source){
  const passage=$('passage');
  const reread=document.createElement('button');
  reread.id='reread';reread.textContent='Прочитать ещё раз';
  passage.after(reread);
  const reading=on=>{
   passage.hidden=!on;reread.hidden=on;booth.hidden=on;
   if(on)audio.pause();
   modal.scrollTop=0;
  };
  reading(true);
  $('readDone').onclick=()=>reading(false);
  reread.onclick=()=>reading(true);
 }
 async function acceptVoice(file,reason=''){
  state('loading');
  let pcm;
  if(localSpeech){
   try{
    if(file.pcm)pcm=file.pcm;
    else{
     const sample=await pcm16(file.audioBlob);
     pcm=sample.pcm;
     file.recognition=sample.recognition;
    }
   }
   catch(error){
    if(booth.isConnected)state(recording?'preview':'idle',error.message);
    return;
   }
   if(!booth.isConnected||!modal.open)return;
   file.durationMs=pcm.length/16;
   file.pcm=pcm;
  }
  recording=file;
  if(url)URL.revokeObjectURL(url);
  url=URL.createObjectURL(file.audioBlob);
  audio.src=url;
  state('preview',reason);
  previewer?.transcribe(file.recognition||pcm,!!file.recognition);
  delete file.recognition;
 }
 if(localSpeech)$('voiceFile').onchange=e=>{
  const file=e.target.files[0];
  e.target.value='';
  if(!file||saving||session)return;
  audio.pause();
  stopExample();
  acceptVoice({audioBlob:file.slice(0,file.size,file.type),mimeType:file.type});
 };
 mic.onclick=()=>{
  if(session){session.stop();return}
  stopExample();
  audio.pause();

  state('pending');
  session=capture({
   rawCapture:localSpeech?openRawSpeech:null,
   onStream:attachMeter,
   started(){state('live')},
   tick(ms){$('clock').textContent=clock(ms)+' / 01:00'},
   finishing(){mic.disabled=true},
   failed(message){
    releaseMeter?.();
    session=null;
    state(recording?'preview':'idle',message);
   },
   ready(file,reason){
    releaseMeter?.();
    session=null;
    if(file.durationMs<450){
     state(recording?'preview':'idle','Слишком коротко. Попробуй ещё раз и произнеси фразу целиком.');
     return;
    }
    acceptVoice(file,reason);
   }
  });
  session.begin();
 };
 submit.onclick=async()=>{
  if(!recording||saving||session||submit.disabled)return;
  if(schoolMode&&!$('heard').value.trim()){
   $('msg').textContent='Проверь расшифровку. Если слов нет, запиши ответ ещё раз или впиши то, что сказал.';
   $('heard').focus();return;
  }
  const attempt={
   id,studentId,student:prefs.name,stop:k,cityId:topic?null:keys[s.c],
   kind:topic?'conversation':'map',scenarioId:lesson.id||null,
   place:lesson.trial?'Пробный урок · В библиотеку':lesson.id==='game'?lesson.title:topic?'Разговор · '+lesson.title:names[s.c]+' · '+s.name_ru,
   prompt:topic?lesson.question:prompt,example,destination:target??null,
   time:Date.now(),durationMs:recording.durationMs,mimeType:recording.mimeType,review:null,
   transcript:localSpeech?$('heard').value.trim():''
  };
  saving=true;
  $('close').disabled=true;
  audio.pause();
  state('saving');
  let result;
  try{
   if(schoolMode){
    result=await schoolApi('submit',{...attempt,trial:!!lesson.trial,assignmentId:lesson.assignmentId||null,
     source:lesson.source||'',pcm:encodeAudio(recording.pcm)});
   }else await saveAttempt(attempt,recording.audioBlob);
  }catch(error){
   saving=false;
   state('preview',schoolMode?error.message:'Запись не сохранена. Проверь свободное место и доступ браузера к хранилищу, затем повтори отправку.');
   return;
  }finally{
   saving=false;
   $('close').disabled=false;
  }
  clearMedia();
  cartoon(lesson.trial?'win':'success',true);
  if(schoolMode)return afterSchoolSubmit(lesson,result);
  window.dispatchEvent(new CustomEvent('qazaqjol:attempt',{detail:{...attempt,audioBlob:recording.audioBlob}}));
  if(topic)talkSaved();
  else finishStop(k);
 };
}
function finishStop(k,grade){
 const advance=!passed(k)&&active===k;
 if(advance){progress[stops[k].c]++;saveProgress()}
 modal.close();
 if(advance)afterStop(k);
 else draw();
 if(!advance||progress[selected]<data[keys[selected]].length)notice(grade?'Предварительно · '+grade+' / 10. Подробности в дневнике.':'Ответ сохранён. Загляни в профиль.');
}
mapControls();
draw();
map.refresh();
if(schoolMode)bootSchool();
else{
 window.addEventListener('hashchange',teacherRoute);
 teacherRoute();
}
