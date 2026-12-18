// Один локальный журнал на класс. Аудио читаем только при открытии работы.
const classKey='qazaqJol.class.v1';
function readClass(){
 try{return JSON.parse(localStorage.getItem(classKey))||{}}catch{return {}}
}
function saveClass(roster){
 localStorage.setItem(classKey,JSON.stringify(roster));
}
function switchStudent(id){
 try{
  localStorage.setItem('qazaqJol.student',id);
  location.reload();
 }catch{alert('Браузер запретил сохранение профилей.')}
}
function rosterPanel(){
 const roster={...readClass(),[studentId]:prefs.name};
 return '<details class="roster"><summary>Сменить ученика</summary><p>У каждого ученика свои записи и маршрут на этом устройстве.</p>'+
  Object.entries(roster).map(([id,name])=>'<button data-student="'+esc(id)+'" '+(id===studentId?'disabled':'')+'>'+esc(name)+(id===studentId?' · сейчас':'')+'</button>').join('')+
  '<form id="addStudent"><label>Новый ученик<input name="person" maxlength="24" required placeholder="Имя или псевдоним"></label><button class="secondary">Создать профиль</button></form></details>';
}
function wireRoster(){
 for(const button of page.querySelectorAll('[data-student]'))button.onclick=()=>switchStudent(button.dataset.student);
 $('addStudent').onsubmit=e=>{
  e.preventDefault();
  const input=e.target.elements.person;
  const name=input.value.trim();
  const roster={...readClass(),[studentId]:prefs.name};
  if(!name||Object.values(roster).includes(name)){input.focus();input.placeholder='Выбери другое имя';input.value='';return}
  const id=crypto.randomUUID();
  try{
   saveClass({...roster,[id]:name});
   switchStudent(id);
  }catch{alert('Не удалось сохранить профиль. Проверь настройки браузера.')}
 };
}
let dbConnection;
function openJournal(){
 if(!dbConnection){
  dbConnection=new Promise((resolve,reject)=>{
   const request=indexedDB.open('qazaqJol.answers',1);
   request.onupgradeneeded=()=>{
    request.result.createObjectStore('attempts',{keyPath:'id'});
    request.result.createObjectStore('audio');
   };
   request.onerror=()=>reject(request.error);
   request.onsuccess=()=>resolve(request.result);
  }).catch(error=>{dbConnection=null;throw error});
 }
 return dbConnection;
}
async function journalTransaction(stores,mode,operation){
 const db=await openJournal();
 return new Promise((resolve,reject)=>{
  const transaction=db.transaction(stores,mode);
  transaction.onabort=()=>reject(transaction.error);
  try{
   const request=operation(transaction);
   transaction.oncomplete=()=>resolve(request.result);
  }catch(error){
   transaction.abort();
   reject(error);
  }
 });
}
function saveAttempt(attempt,audioBlob){
 return journalTransaction(['attempts','audio'],'readwrite',transaction=>{
  transaction.objectStore('audio').add(audioBlob,attempt.id);
  return transaction.objectStore('attempts').add(attempt);
 });
}
function loadAttempts(){
 return journalTransaction(['attempts'],'readonly',transaction=>transaction.objectStore('attempts').getAll());
}
function loadAudio(id){
 return journalTransaction(['audio'],'readonly',transaction=>transaction.objectStore('audio').get(id));
}
function saveReview(attempt,review){
 return journalTransaction(['attempts'],'readwrite',transaction=>{
  const store=transaction.objectStore('attempts');
  const read=store.get(attempt.id);
  read.onsuccess=()=>{
   const latest=read.result;
   if(!latest||latest.review?.time!==attempt.review?.time){transaction.abort();return}
   store.put({...latest,review});
  };
  return read;
 });
}
const criteriaLabels=['Выполнение задания','Связность речи','Уместность слов'];
const issueLabels=['Пропущен ориентир','Порядок действий','Связки между фразами','Выбор слов','Произношение','Неполный ответ'];
function reviewScore(review){
 return review.scores.reduce((sum,value)=>sum+value,0)+' / 6';
}
let studentURL;
function releaseStudentAudio(){
 page.querySelectorAll('audio').forEach(audio=>audio.pause());
 if(studentURL)URL.revokeObjectURL(studentURL);
 studentURL=null;
}
async function showMyAnswers(){
 const slot=$('myAnswers');
 try{
  const answers=(await loadAttempts()).filter(row=>row.studentId===studentId).sort((a,b)=>b.time-a.time);
  if(!slot.isConnected)return;
  slot.innerHTML=(answers.length?answers.map((row,index)=>{
   const check=row.review;
   return '<details class="my-work"><summary>'+esc(row.place)+' · '+(check?reviewScore(check):'На проверке')+'</summary>'+
    '<small>'+new Date(row.time).toLocaleString('ru')+'</small><div class="listen-back" data-play="'+esc(row.id)+'"></div>'+
    (check?'<p><b>Совет учителя</b><br>'+esc(check.tip)+'</p>'+(check.transcript?'<p lang="kk">'+esc(check.transcript)+'</p>':'')+criteriaLabels.map((c,i)=>'<div>'+c+' · '+check.scores[i]+'/2</div>').join('')+
     (check.issues.length?'<p>Повтори — '+check.issues.map(esc).join(', ')+'</p>':''):(row.transcript?'<p lang="kk">'+esc(row.transcript)+'</p>':'')+'<p>Здесь появится совет учителя после проверки.</p>')+
    '<button class="secondary" data-again="'+index+'">Ответить ещё раз</button></details>';
  }).join(''):'<p>Пока нет записей. Начни маршрут на карте и ответь голосом. Здесь появятся запись и совет учителя.</p><button class="primary" id="toMap">Перейти к карте</button>');
  if($('toMap'))$('toMap').onclick=()=>showTab(0);
  for(const item of slot.querySelectorAll('.my-work')){
   item.ontoggle=async()=>{
    const player=item.querySelector('[data-play]');
    if(!item.open){player.querySelector('audio')?.pause();return}
    for(const sibling of slot.querySelectorAll('details'))if(item!==sibling)sibling.open=false;
    releaseStudentAudio();
    player.replaceChildren();
    try{
     const blob=await loadAudio(player.dataset.play);
     if(!item.open||!item.isConnected||!teacher.hidden)return;
     studentURL=URL.createObjectURL(blob);
     const audio=new Audio(studentURL);
     audio.controls=true;
     player.replaceChildren(audio);
    }catch{player.textContent='Не удалось открыть запись.'}
   };
  }
  for(const button of slot.querySelectorAll('[data-again]'))button.onclick=()=>{ 
   const row=answers[button.dataset.again];
   if(row.scenarioId)openTopic(row.scenarioId);
   else if(Number.isInteger(row.stop))startRecordingAt(row.stop);
  };
 }catch{slot.textContent='Не удалось открыть ответы. Разреши хранение данных в браузере.'}
}
