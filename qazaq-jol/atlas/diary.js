const gradeOf=row=>row.review?.grade??row.auto?.grade;
function meanMark(rows){
 const grades=rows.map(gradeOf).filter(n=>Number.isFinite(n));
 return grades.length?(grades.reduce((s,n)=>s+n,0)/grades.length).toLocaleString('ru',{maximumFractionDigits:1,minimumFractionDigits:1}):'—';
}
const entryById=(rows,id)=>rows.find(entry=>entry.id===id);
const dateLabel=stamp=>new Date(stamp).toLocaleString('ru',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
function deadline(due){
 if(!due)return 'Без срока';
 const date=new Date(due+'T23:59:59');
 return (date<Date.now()?'Срок прошёл · ':'До ')+date.toLocaleDateString('ru',{day:'numeric',month:'long',year:'numeric'});
}
function markStats(rows){
 return `<div class="qstats"><div>Средний балл<strong>${meanMark(rows)} <small>/ 10</small></strong></div>
 <div>Ответов<strong>${rows.length}</strong></div>
 <div>Проверено<strong>${rows.filter(r=>r.review).length}</strong></div></div>`;
}
function homeRow(a){
 const lesson=entryById(schoolData.lessons,a.lessonId);
 const last=schoolData.attempts.find(x=>x.assignmentId===a.id);
 return `<div class="qsheet qtask"><div><small>${esc(entryById(schoolData.classes,a.classId)?.name)} · ${deadline(a.due)}</small>
 <h3>${esc(lesson.title)}</h3><div>${esc(lesson.prompt)}</div>
 ${last?`<strong>${last.review?'Проверено':'Сдано · на проверке'} · ${gradeOf(last)} / 10</strong>`:''}</div>
 <button class="secondary" data-assignment="${a.id}">${last?'Повторить':'Выполнить'} ${ico('right')}</button></div>`;
}
function attemptCard(row){
 const mark=row.review||row.auto;
 return `<details class="my-work" data-attempt="${row.id}">
 <summary><span><small>${dateLabel(row.time)} · ${row.review?'Учитель':'Предварительно'}</small>
 ${esc(row.place)}</span><b class="qmark">${gradeOf(row)} / 10</b></summary>
 <div class="listen-back"></div><p lang="kk">${esc(row.review?.transcript||row.transcript)}</p>
 ${row.review?.transcript&&row.review.transcript!==row.transcript?'':languageHelp(row.auto)}
 <div class="qsub">${criteriaLabels.map((label,i)=>`<div>${label}<strong>${mark.scores[i]} / 2</strong></div>`).join('')}</div>
 ${row.review?.issues?.length?`<p>Что повторить · ${row.review.issues.map(esc).join(', ')}</p>`:''}
 <p class="qadvice"><b>${row.review?'Совет учителя':'Подсказка Жолдаса'}</b><br>${esc(mark.tip)}</p>
 <button data-repeat="${row.id}" class="secondary">Ответить ещё раз</button></details>`;
}
function startAssigned(id){
 const a=entryById(schoolData.assignments,id);
 if(a)startHomework(entryById(schoolData.lessons,a.lessonId),id);
}
function diaryView(){
 const {attempts,assignments}=schoolData;
 const todo=assignments.filter(a=>!attempts.some(r=>r.assignmentId===a.id));
 const completed=assignments.filter(a=>!todo.includes(a));
 page.innerHTML=`<section class="content school">
 <div class="qrow"><h1>Мой дневник</h1><button data-refresh class="qsoft">Обновить</button></div>
 ${markStats(attempts)}
 <small>Среднее по всем ответам. Оценка учителя заменяет предварительную.</small>
 <h2>Домашние задания · ${todo.length}</h2>
 ${todo.map(homeRow).join('')||`<div class="qsheet">${schoolData.classes.length?'На сегодня всё готово.':'Вступи в класс в профиле, чтобы получать задания.'}</div>`}
 ${completed.length?`<details class="qsheet"><summary>Выполнено · ${completed.length}</summary>${completed.map(homeRow).join('')}</details>`:''}
 <h2>Мои ответы</h2>
 ${attempts.map(attemptCard).join('')||'<p>Здесь появится первый ответ.</p>'}
 </section>`;
 page.querySelectorAll('[data-assignment]').forEach(b=>b.onclick=()=>startAssigned(b.dataset.assignment));
 page.querySelectorAll('[data-repeat]').forEach(b=>b.onclick=()=>{
  const row=entryById(attempts,b.dataset.repeat);
  if(row.assignmentId)return startAssigned(row.assignmentId);
  if(row.scenarioId==='game')return playSpeech(row.place,row.prompt,row.example);
  if(row.scenarioId==='retell')return openRetell();
  if(row.scenarioId)return openTopic(row.scenarioId);
  startRecordingAt(row.stop);
 });
 for(const card of page.querySelectorAll('[data-attempt]')){
  card.ontoggle=async()=>{
   const box=card.querySelector('.listen-back');
   if(!card.open){box.querySelector('audio')?.pause();box.replaceChildren();return}
   for(const el of page.querySelectorAll('[data-attempt]'))if(el!==card)el.open=false;
   releaseStudentAudio();
   try{
    const blob=await schoolApi('audio',{id:card.dataset.attempt});
    if(!box.isConnected||!card.open)return;
    studentURL=URL.createObjectURL(blob);
    const player=new Audio(studentURL);
    player.controls=true;box.replaceChildren(player);
   }catch{box.textContent='Не удалось открыть аудио.'}
  };
 }
}
function profileView(){
 const {user,classes,invitations,attempts}=schoolData;
 page.innerHTML=`<section class="content school">
 <header class="banner personal"><div><small>УЧЕНИК · @${esc(user.login)}</small><h1>${esc(user.name)}</h1>
 <p>${classes.length?classes.map(c=>esc(c.name)).join(' · '):'Класс пока не выбран'}</p></div>${saiga('card')}</header>
 ${markStats(attempts)}
 ${soundToggle()}
 <button class="primary" id="goDiary">Дневник и домашние задания ${ico('right')}</button>
 <div class="qrow"><h2>Мои классы</h2><button class="qsoft" data-refresh>Обновить</button></div>
 ${classes.map(c=>`<div class="qsheet qrow"><b>${esc(c.name)}</b><span>${esc(c.teacherName)}</span></div>`).join('')}
 ${invitations.map(c=>`<form class="qsheet qform invite"><b>${esc(c.teacherName)} приглашает в ${esc(c.name)}</b>
 <small>После вступления учитель увидит твои новые ответы и записи.</small><input name="code" type="hidden" value="${esc(c.code)}"><button type="submit" class="secondary">Принять приглашение</button><p role="status"></p></form>`).join('')}
 <form class="qsheet qform" id="enrol"><label>Код от учителя<input name="code" placeholder="Введи код класса" required maxlength="40" autocomplete="off"></label>
 <small>Новые ответы будут доступны учителям твоих классов.</small><button class="secondary" type="submit">Вступить в класс</button><p role="status"></p></form>
 <h2>Путешествие по Казахстану</h2>
 <div class="qsheet">${names.map((name,c)=>`<div class="qcity"><span>${name}</span><progress max="${data[keys[c]].length}" value="${progress[c]}"></progress>${progress[c]} / ${data[keys[c]].length}</div>`).join('')}</div>
 <details class="qsheet"><summary>Мой аккаунт</summary>
 <form class="qform" id="rename"><label>Имя или псевдоним<input name="name" value="${esc(user.name)}" required maxlength="80"></label><button class="secondary" type="submit">Сохранить имя</button><p role="status"></p></form>
 <label class="qcheck"><input type="checkbox" id="translate">Показывать пример сразу</label>
 <label class="qcheck"><input type="checkbox" id="reduced">Уменьшить движение</label></details>
 <div class="qrow"><a class="jury-link" href="./jury.html">Записи и расшифровка для жюри →</a><button class="qsoft" id="logout">Выйти</button></div></section>`;
 $('goDiary').onclick=()=>showTab(3);
 $('logout').onclick=signOut;
 for(const f of page.querySelectorAll('.invite,#enrol'))schoolForm(f,async v=>{await schoolApi('joinClass',v);studentDashboard(2)});
 schoolForm($('rename'),async v=>{await schoolApi('rename',v);prefs.name=v.name.trim();studentDashboard(2)});
 for(const id of ['translate','reduced']){
  $(id).checked=prefs[id];
  $(id).onchange=e=>{prefs[id]=e.target.checked;savePrefs();motionSetting()};
 }
}
async function studentDashboard(index){
 releaseStudentAudio();
 const loading=document.createElement('div');
 loading.className='content';loading.textContent='Загружаем…';page.replaceChildren(loading);
 try{
  await refreshSchool();
  if(!loading.isConnected||index!==tab)return;
  if(index===3)diaryView();else profileView();
  page.querySelector('[data-refresh]').onclick=()=>studentDashboard(index);
 }catch(err){loading.textContent=err.message}
}
