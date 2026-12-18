const gate=$('welcome');
let schoolData;
const guideName='Жолдас';
const brandLabel=`<span class="qbrand">${logo}Qazaq Jol</span>`;
const routePicture=`<div class="qpath" aria-label="Школа, парк, библиотека">
 <div>${art('school')}${voicedText('Мектеп')}</div>${ico('arrow')}<div>${art('park')}${voicedText('Саябақ')}</div>${ico('arrow')}<div>${art('library')}${voicedText('Кітапхана')}</div></div>`;
const shortStory='Әлия атасымен бірге Жайық өзенінің жағасына барды. Олар суда жүзіп жүрген аққуларды көрді. Әлия құстардың суретін салды. Кешке ол суретін анасына көрсетті.';
const retellPrompt='Мәтінді оқып, өз сөзіңмен айтып бер.';
const schoolApi=async(op,data={})=>{
 const response=await fetch('/api/school/'+op,{method:'POST',credentials:'same-origin',
  headers:{'Content-Type':'application/json','X-Soyle':'1','X-QJ-User':studentId},body:JSON.stringify(data)});
 if(op==='audio'&&response.ok)return response.blob();
 const result=await response.json().catch(()=>({}));
 if(!response.ok){
  if(response.status===401)resetUser();
  throw Error(result.error||'Не удалось выполнить запрос. Проверь данные и повтори.');
 }
 return result;
};
async function refreshSchool(initial=false){
 schoolData=await schoolApi(initial?'session':'state');
 if(!schoolData.user)return schoolData;
 if(schoolData.user.role==='student'){
  const {assignments,attempts,invitations}=schoolData;
  const sent=new Set(attempts.map(a=>a.assignmentId));
  setBadge(3,assignments.filter(a=>!sent.has(a.id)).length,'Домашних заданий');
  setBadge(2,invitations.length,'Приглашений');
 }
 return schoolData;
}
function setBadge(index,count,hint){
 const item=dock.querySelector('[data-tab="'+index+'"]');
 item.querySelector('.qbadge')?.remove();
 if(!count)return;
 const badge=document.createElement('b');
 badge.className='qbadge';badge.textContent=String(count);
 badge.setAttribute('aria-label',hint+' · '+count);
 item.append(badge);
}
function resetUser(){
 sessionStorage.removeItem('qjUser');
 location.replace(location.pathname);
}
function notifyAccountChange(){
 try{localStorage.setItem('qjAccountChange',crypto.randomUUID())}catch{}
}
if(schoolMode)window.addEventListener('storage',event=>{
 if(event.key==='qjAccountChange')resetUser();
});
async function signOut(){
 try{await schoolApi('logout');notifyAccountChange();resetUser()}
 catch(error){alert('Не удалось выйти из аккаунта. '+error.message)}
}
function schoolForm(form,action){
 form.onsubmit=async event=>{
  event.preventDefault();
  const btn=form.querySelector('[type=submit]'),status=form.querySelector('[role=status]');
  if(btn.disabled)return;
  const data=Object.fromEntries(new FormData(form));
  btn.disabled=true;status.textContent='';
  try{await action(data)}
  catch(error){status.textContent=error.message}
  finally{btn.disabled=false}
 };
}
function landscape(){
 return `<div class="qland">${brandLabel}
 <div class="qintro"><h1>Сәлем! Я ${guideName}.</h1><p>Путешествуй по Казахстану и говори по‑казахски!</p></div>
 <svg class="qsky" viewBox="0 0 460 320" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
 <circle cx="345" cy="87" r="45" fill="#ffd269"/><path d="M27 62h73m-45-12h26m279 59h64" stroke="white" stroke-width="12" stroke-linecap="round"/>
 ${at(-28,35,3.4,hills)}${at(210,100,2.3,hills)}
 <path d="M0 173Q127 120 284 182T460 130V320H0Z" fill="#92c789"/>
 ${at(413,175,1.7,fir)}${at(68,176,1.8,fir)}${at(109,186,1.1,fir)}
 <path d="M0 205Q184 246 310 178T460 202V320H0Z" fill="#5ea875"/>
 <path d="M335 320Q134 251 299 216T334 172Q393 190 319 219T435 320Z" fill="#ffe6ab"/>
 <path d="M0 249Q95 228 247 320H0Z" fill="#378e70"/>
 ${at(22,259,2.3,fir)}${at(420,269,2.7,fir)}${at(380,261,1.35,fir)}
 </svg><div class="qfriend">${saiga('card')}</div></div>`;
}
function authScreen(mode='register',role='student'){
 const signup=mode==='register';
 gate.hidden=false;
 gate.innerHTML=`<section class="qentry">${landscape()}<div class="qaccess">
 <div class="qkicker">КАЗАХСКИЙ ЯЗЫК · 7 КЛАСС</div>
 <h2>${signup?'Давай знакомиться':'С возвращением!'}</h2>
 <form id="auth" class="qform">
 ${signup?`<div class="qroles"><button type="button" data-role="student" aria-pressed="${role==='student'}">${ico('user')}Ученик</button>
 <button type="button" data-role="teacher" aria-pressed="${role==='teacher'}">${ico('cards')}Учитель</button></div>
 <label>Как тебя называть?<input name="name" placeholder="Имя или псевдоним" maxlength="80" required autocomplete="nickname"></label>`:''}
 <label>Логин<input name="login" autocomplete="username" minlength="3" maxlength="64" placeholder="Например, arman7" required></label>
 <label>Пароль<input name="password" type="password" autocomplete="${signup?'new':'current'}-password" minlength="8" maxlength="256" placeholder="От 8 символов" required></label>
 <label class="qRemember"><input name="remember" type="checkbox" checked>Запомнить меня на 7 дней</label>
 <p role="status"></p><button type="submit" class="qmain">${signup?(role==='student'?'Начать пробный урок':'Создать кабинет учителя'):'Войти'} ${ico('arrow')}</button></form>
 <p class="qswap">${signup?'Уже есть аккаунт?':'Впервые здесь?'} <button id="switchAuth">${signup?'Войти':'Зарегистрироваться'}</button></p>
 <a href="./jury.html" class="qdemo">${ico('demo')} Записи и расшифровка для жюри</a></div></section>`;
 $('switchAuth').onclick=()=>authScreen(signup?'login':'register');
 gate.querySelectorAll('[data-role]').forEach(b=>b.onclick=()=>{
  role=b.dataset.role;
  gate.querySelectorAll('[data-role]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
  $('auth').querySelector('[type=submit]').innerHTML=(role==='teacher'?'Создать кабинет учителя':'Начать пробный урок')+ico('arrow');
 });
 schoolForm($('auth'),async values=>{
  const result=await schoolApi(mode,{...values,role,remember:values.remember==='on'});
  sessionStorage.setItem('qjUser',result.user.id);
  notifyAccountChange();
  location.reload();
 });
}
function trialScreen(){
 gate.hidden=false;
 gate.innerHTML=`<section class="qentry">${landscape()}<div class="qaccess">
 <div class="qkicker">ПРОБНЫЙ УРОК · ДО 1 МИНУТЫ</div>
 <h2>В библиотеку</h2><p>${esc(prefs.name)}, помоги мне найти дорогу. Посмотри на схему и объясни маршрут по-казахски.</p>
 ${routePicture}<p class="qquestion" lang="kk">${voicedText('Мектептен кітапханаға қалай баруға болатынын түсіндір.')}</p>
 <p class="qListenTip">Нажми на подчёркнутое слово, чтобы услышать его.</p>
 <button class="qmain" id="tryLesson">${ico('mic')} Перейти к записи</button><p class="qswap"><button id="exitTrial">Выйти из аккаунта</button></p></div></section>`;
 $('exitTrial').onclick=signOut;
 $('tryLesson').onclick=()=>showSpeakingTask({...topics.find(t=>t.id==='library'),trial:true,clues:[],k:null});
}
async function bootSchool(){
 $('journey').hidden=true;
 sessionStorage.removeItem('qjSession');
 try{
  const {user,attempts}=await refreshSchool(true);
  if(!user){sessionStorage.removeItem('qjUser');return authScreen()}
  // Progress and preferences were keyed before the asynchronous session check.
  if(studentId!==user.id){
   sessionStorage.setItem('qjUser',user.id);
   return location.reload();
  }
  prefs.name=user.name;
  if(user.role==='teacher'){teacher.hidden=false;return renderDesk()}
  if(!user.trialDone)return trialScreen();
  for(const row of attempts){
   if(Number.isInteger(row.stop)&&stops[row.stop]){
    const {c,i}=stops[row.stop];progress[c]=Math.max(progress[c],i+1);
   }
  }
  const last=attempts.find(r=>Number.isInteger(r.stop));
  if(last)selected=stops[last.stop]?.c??0;
  gate.hidden=true;
  $('journey').hidden=false;
  draw();map.refresh();
  if(location.hash==='#profile')showTab(2);
  if(location.hash==='#diary')showTab(3);
  if(location.hash==='#games')showTab(4);
 }catch(e){
  gate.hidden=false;
  gate.innerHTML=`<div class="qaccess">${esc(e.message)}<button class="qmain" id="retryBoot">Попробовать снова</button></div>`;
  $('retryBoot').onclick=()=>location.reload();
 }
}
function encodeAudio(pcm){
 const bytes=new Uint8Array(pcm.buffer,pcm.byteOffset,pcm.byteLength);
 let binary='';
 for(let i=0;i<bytes.length;i+=16384)binary+=String.fromCharCode(...bytes.subarray(i,i+16384));
 return btoa(binary);
}
function afterSchoolSubmit(lesson,result){
 if(!lesson.id){finishStop(lesson.k,result.auto.grade);return}
 if(lesson.assignmentId)refreshSchool().catch(()=>{});
 const trial=lesson.trial;
 if(trial){
  gate.hidden=true;$('journey').hidden=false;map.refresh();
  schoolData.user.trialDone=true;
 }
 $('lesson').innerHTML=`<div class="sent">${saiga('card')}<h2 id="lesson-title" tabindex="-1">${trial?'Первый урок пройден!':lesson.assignmentId?'Задание отправлено':'Ответ сохранён'}</h2>
 <strong class="qgrade">${result.auto.grade} / 10</strong><p>Предварительная оценка тренажёра</p>
 ${languageHelp(result.auto)}<p>${esc(result.auto.tip)}</p><button class="primary" id="toAnswers">Открыть дневник</button>
 <button id="moreTalk">${trial?(location.hash==='#games'?'К играм':'К карте'):'Ответить ещё раз'}</button></div>`;
 modal.scrollTop=0;
 $('lesson-title').focus();
 $('toAnswers').onclick=()=>{modal.close();showTab(3)};
 $('moreTalk').onclick=()=>{
  if(!trial)return showSpeakingTask({...lesson,trial:false});
  modal.close();
  if(location.hash==='#games')showTab(4);
 };
}
function openRetell(){
 startHomework({kind:'retell',title:'На берегу Жайыка',source:shortStory,prompt:retellPrompt,example:''});
}
function startHomework(item,assignmentId=null){
 const retell=item.kind==='retell';
 showSpeakingTask({k:null,id:assignmentId?'homework':item.kind,assignmentId,title:item.title,
  question:item.prompt,ru:retell?'Прочитай текст, затем перескажи его своими словами.':'Ответь по-казахски.',
  prompt:item.kind==='route'?'Мектеп → Саябақ → Кітапхана. У парка поверни направо.':'',
  source:item.source,example:item.example,meaning:'',autoTask:item.kind,clues:[]});
}
