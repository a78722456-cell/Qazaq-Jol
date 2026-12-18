let deskTab='classes',focusClass='',focusLesson='',filterClass='',filterStudent='',filterStatus='',pickedAnswer='';
const lessonTypes={speech:'Устный ответ',retell:'Пересказ',route:'Маршрут в библиотеку',map:'Задание на карте',opinion:'Мнение об Атырау',greeting:'Поздравление'};
const byStudent=id=>entryById(schoolData.students,id);
function options(items,selected,field='name'){
 return items.map(i=>`<option value="${esc(i.id)}" ${i.id===selected?'selected':''}>${esc(i[field])}</option>`).join('');
}
async function goDesk(id,message=''){
 const old=$('deskMessage');
 try{
  await refreshSchool();deskTab=id;renderDesk();
  $('deskMessage').textContent=message;
 }catch(err){if(old)old.textContent=err.message}
}
function renderDesk(){
 const {user,students,classes,attempts}=schoolData;
 const menus=[['classes','Классы'],['lessons','Уроки'],['tasks','Домашние задания'],['reviews','Проверка']];
 releasePlayback();
 teacher.innerHTML=`<div class="desk school">
 <header>${brandLabel}<div class="qrow">${soundToggle()}<button id="deskReload">Обновить</button><button id="logout">Выйти</button></div></header>
 <div class="qteacher"><div><div class="qkicker">КАБИНЕТ УЧИТЕЛЯ</div><h1>${esc(user.name)}</h1>
 <span>Классов · ${classes.length}　 Учеников · ${students.length}　 На проверке · ${attempts.filter(r=>!r.review).length}</span></div>${saiga('card')}</div>
 <nav class="switch">${menus.map(([id,title])=>`<button data-desk="${id}" aria-pressed="${id===deskTab}">${title}</button>`).join('')}</nav>
 <p id="deskMessage" role="status"></p><section id="work"></section>
 <footer class="qrow"><a href="./jury.html">Записи и расшифровка для жюри →</a><small>@${esc(user.login)}</small></footer></div>`;
 teacher.querySelectorAll('[data-desk]').forEach(b=>b.onclick=()=>goDesk(b.dataset.desk));
 $('logout').onclick=signOut;
 $('deskReload').onclick=()=>goDesk(deskTab);
 ({classes:classesDesk,lessons:lessonsDesk,tasks:tasksDesk,reviews:reviewsDesk})[deskTab]();
}
function classesDesk(){
 const {classes,students,attempts}=schoolData;
 const cls=entryById(classes,focusClass)||classes[0];
 const people=cls?students.filter(s=>cls.studentIds.includes(s.id)):[];
 if(cls)focusClass=cls.id;
 $('work').innerHTML=`<div class="qgrid">
 <div class="qcolumn"><section class="qsheet"><h2>Мои классы</h2>
 ${classes.map(c=>`<button class="qlist" aria-pressed="${c.id===focusClass}" data-class="${c.id}"><b>${esc(c.name)}</b><small>${c.studentIds.length} уч.</small></button>`).join('')}
 <form class="qform" id="newClass"><label>Название класса<input required name="name" maxlength="80" placeholder="Например, 7 А"></label>
 <button type="submit" class="save">Создать класс</button><p role="status"></p></form></section>
 <details class="qsheet"><summary>Имя в профиле</summary><form class="qform" id="teacherRename"><label>Имя<input required name="name" maxlength="80" value="${esc(schoolData.user.name)}"></label><button type="submit">Сохранить имя</button><p role="status"></p></form></details></div>
 ${cls?`<section class="qsheet"><div class="qrow"><h2>${esc(cls.name)}</h2><span class="qcode">Код класса <b>${esc(cls.code)}</b></span></div>
 <p>Поделитесь кодом или пригласите ученика по логину. Ученик подтвердит вступление в профиле.</p>
 <form class="qform" id="invite"><label>Логин ученика<input required name="login" placeholder="Логин на платформе" maxlength="64"></label>
 <button type="submit">Пригласить</button><p role="status"></p></form>
 ${cls.pendingLogins.length?`<p>Ожидают подтверждения · ${cls.pendingLogins.map(esc).join(', ')}</p>`:''}
 <h3>Ученики · ${people.length}</h3>
 ${people.map(person=>{
  const rows=attempts.filter(a=>a.studentId===person.id&&inClass(a,cls));
  return `<button class="qlist" data-person="${person.id}"><span><b>${esc(person.name)}</b><small>@${esc(person.login)} · Ответов ${rows.length}</small></span>
  <b class="qmark">${meanMark(rows)} / 10</b></button>`;
 }).join('')||'<p>Здесь появятся имена учеников и средние баллы по доступным ответам.</p>'}
 <button id="toAssign" class="save">Выдать задание</button></section>`:
 `<div class="empty">${saiga()}<h2>Начните с первого класса</h2><p>Создайте класс, пригласите учеников и подготовьте первый урок.</p></div>`}</div>`;
 schoolForm($('teacherRename'),async v=>{await schoolApi('rename',v);await goDesk('classes','Имя изменено.')});
 schoolForm($('newClass'),async v=>{focusClass=(await schoolApi('createClass',v)).id;await goDesk('classes','Класс создан.')});
 if(!cls)return;
 schoolForm($('invite'),async v=>{await schoolApi('addStudent',{...v,classId:cls.id});await goDesk('classes','Приглашение отправлено в профиль ученика.')});
 $('toAssign').onclick=()=>goDesk(schoolData.lessons.length?'tasks':'lessons');
 teacher.querySelectorAll('[data-class]').forEach(b=>b.onclick=()=>{focusClass=b.dataset.class;classesDesk()});
 teacher.querySelectorAll('[data-person]').forEach(b=>b.onclick=()=>{
  filterClass=cls.id;filterStudent=b.dataset.person;filterStatus='';goDesk('reviews');
 });
}
function lessonsDesk(){
 const {lessons}=schoolData;
 $('work').innerHTML=`<div class="qgrid qcreate">
 <form id="newLesson" class="qsheet qform"><h2>Новый урок</h2>
 <label>Взять за основу<select id="lessonBase"><option value="">Свой урок</option>
 <optgroup label="Разговор">${topics.map(t=>`<option value="${t.id}">${esc(t.title)}</option>`).join('')}<option value="retell">Пересказ о Жайыке</option></optgroup>
 ${keys.map((key,c)=>`<optgroup label="${names[c]}">${data[key].map((s,i)=>`<option value="stop-${offsets[c]+i}">${i+1}. ${esc(s.name_ru)}</option>`).join('')}</optgroup>`).join('')}
 </select></label>
 <label>Формат<select name="kind">${Object.entries(lessonTypes).map(([key,label])=>`<option value="${key}">${label}</option>`).join('')}</select></label>
 <label>Название<input name="title" required maxlength="160" placeholder="Моё любимое место"></label>
 <label>Задание для ученика<textarea required name="prompt" rows="3" maxlength="3000" placeholder="Расскажи по-казахски, что тебе нравится в твоём городе."></textarea></label>
 <label id="sourceField" hidden>Текст для пересказа<textarea name="source" rows="6" maxlength="12000"></textarea></label>
 <label id="exampleField">Пример ответа на казахском<textarea name="example" rows="3" maxlength="3000" placeholder="Например, Маған Атырау ұнайды, өйткені…"></textarea><small>Укажите образец для автоматической проверки свободного ответа. Без образца важна оценка учителя.</small></label>
 <button type="submit" class="save">Сохранить урок</button><p role="status"></p></form>
 <div><h2>Мои уроки · ${lessons.length}</h2>
 ${[...lessons].reverse().map(l=>`<article class="qsheet"><small>${lessonTypes[l.kind]}</small>
 <h3>${esc(l.title)}</h3><p>${esc(l.prompt)}</p>
 ${l.source||l.example?`<details><summary>Материал урока</summary><p lang="kk">${esc(l.source||l.example)}</p></details>`:''}
 <button data-assign="${l.id}">Выдать задание</button></article>`).join('')||'<p>Создайте собственный урок или начните с образца.</p>'}
 <h3>Заполнить по образцу</h3>
 <div class="qcolumn"><button data-template="library">Путь в библиотеку</button><button data-template="retell">Пересказ о Жайыке</button><button data-template="morning">Перед школой</button></div></div></div>`;
 const f=$('newLesson'),fields=f.elements;
 function configure(kind,template){
  fields.kind.value=kind;
  $('sourceField').hidden=kind!=='retell';fields.source.required=kind==='retell';
  $('exampleField').hidden=kind==='retell';
  if(template){
   fields.title.value=template.title;fields.prompt.value=template.question;
   fields.example.value=template.example||'';fields.source.value=template.source||'';
  }
 }
 const base=$('lessonBase');
 function fromTemplate(id){
  base.value=id;
  if(!id){f.reset();configure('speech');return}
  if(id.startsWith('stop-')){
   const task=speakingTask(Number(id.slice(5)));
   const place=task.s;
   const title=names[place.c]+' · '+place.name_ru;
   const path=place.practice||!place.route_to_next?'':place.name_ru+' → '+task.target;
   const question=[path,task.prompt,...task.clues].filter(Boolean).join('\n');
   configure('map',{title,question,example:task.example});
  }else if(id==='retell'){
   configure('retell',{title:'На берегу Жайыка',question:retellPrompt,source:shortStory});
  }else{
   const topic=topics.find(t=>t.id===id);
   configure(topic.autoTask||'speech',{...topic,question:topic.question+(topic.autoTask==='route'?'':'\n'+topic.prompt)});
  }
  fields.title.focus();
 }
 base.onchange=()=>fromTemplate(base.value);
 fields.kind.onchange=()=>{
  const kind=fields.kind.value;
  const topic=topics.find(t=>t.autoTask===kind);
  if(topic&&!fields.title.value&&!fields.prompt.value)fromTemplate(topic.id);
  else configure(kind);
 };
 teacher.querySelectorAll('[data-template]').forEach(b=>b.onclick=()=>fromTemplate(b.dataset.template));
 schoolForm(f,async v=>{
  if(v.kind!=='retell')v.source='';else v.example='';
  focusLesson=(await schoolApi('createLesson',v)).id;
  await goDesk('lessons','Урок сохранён. Теперь его можно выдать классу или одному ученику.');
 });
 teacher.querySelectorAll('[data-assign]').forEach(b=>b.onclick=()=>{focusLesson=b.dataset.assign;goDesk('tasks')});
}
function tasksDesk(){
 const {classes,students,lessons,assignments,attempts}=schoolData;
 if(!lessons.length||!classes.length){
  $('work').innerHTML=`<div class="empty">${saiga()}<h2>${!classes.length?'Сначала создайте класс':'Нужен хотя бы один урок'}</h2><button id="prerequisite">${!classes.length?'К классам':'Создать урок'}</button></div>`;
  $('prerequisite').onclick=()=>goDesk(!classes.length?'classes':'lessons');return;
 }
 $('work').innerHTML=`<div class="qgrid">
 <form id="giveTask" class="qsheet qform"><h2>Новое задание</h2>
 <label>Урок<select name="lessonId">${options(lessons,focusLesson,'title')}</select></label>
 <label>Класс<select name="classId">${options(classes,focusClass)}</select></label>
 <label>Кому<select name="studentId"></select></label>
 <label>Срок сдачи <small>по желанию</small><input type="date" name="due"></label>
 <button type="submit" class="save">Выдать задание</button><p role="status"></p></form>
 <section><h2>Выданные задания</h2>
 ${assignments.map(a=>{
  const cls=entryById(classes,a.classId);
  const ids=a.studentId?[a.studentId]:cls.studentIds;
  const responses=attempts.filter(r=>r.assignmentId===a.id);
  const submitted=ids.filter(i=>responses.some(r=>r.studentId===i)).length;
  return `<article class="qsheet"><small>${esc(cls.name)} · ${a.studentId?esc(byStudent(a.studentId)?.name):'Весь класс'} · ${deadline(a.due)}</small>
  <h3>${esc(entryById(lessons,a.lessonId).title)}</h3><details><summary>Сдали ${submitted} из ${ids.length}</summary>
  ${ids.map(id=>{const r=responses.find(x=>x.studentId===id);return `<button class="qlist" data-check="${r?.id||''}" ${r?'':'disabled'}>${esc(byStudent(id).name)}<span>${!r?'Не сдано':r.review?gradeOf(r)+' / 10':'На проверке'}</span></button>`}).join('')}</details></article>`;
 }).join('')||'<p>После выдачи здесь появится список сдавших.</p>'}</section></div>`;
 const f=$('giveTask');
 f.elements.classId.onchange=()=>{
  const cls=entryById(classes,f.elements.classId.value);
  f.elements.studentId.innerHTML='<option value="">Весь класс</option>'+options(students.filter(s=>cls.studentIds.includes(s.id)));
 };
 f.elements.classId.onchange();
 schoolForm(f,async v=>{
  await schoolApi('assign',{...v,studentId:v.studentId||null});
  focusClass=v.classId;focusLesson=v.lessonId;
  await goDesk('tasks','Домашнее задание выдано.');
 });
 teacher.querySelectorAll('[data-check]').forEach(b=>b.onclick=()=>{
  filterClass=filterStatus=filterStudent='';pickedAnswer=b.dataset.check;goDesk('reviews');
 });
}
function inClass(row,cls){
 return !cls||!row.assignmentId||entryById(schoolData.assignments,row.assignmentId)?.classId===cls.id;
}
function reviewsDesk(){
 releasePlayback();
 const {classes,students,attempts}=schoolData;
 const cls=entryById(classes,filterClass);
 const people=students.filter(s=>!cls||cls.studentIds.includes(s.id));
 if(!entryById(people,filterStudent))filterStudent='';
 const rows=attempts.filter(r=>inClass(r,cls)&&people.some(s=>s.id===r.studentId)&&(!filterStudent||r.studentId===filterStudent));
 const visible=rows.filter(r=>!filterStatus||(filterStatus==='pending'?!r.review:!!r.review));
 $('work').innerHTML=`<div class="filters">
 <label>Класс<select id="classFilter"><option value="">Все классы</option>${options(classes,filterClass)}</select></label>
 <label>Ученик<select id="studentFilter"><option value="">Все ученики</option>${options(people,filterStudent)}</select></label>
 <label>Ответы<select id="statusFilter"><option value="">Все</option><option value="pending">На проверке</option><option value="checked">Проверено</option></select></label></div>
 ${markStats(rows)}${classReport(rows)}
 <div class="workbench"><section><h2>Ответы</h2><div id="inbox">
 ${visible.map(r=>`<button data-review="${r.id}"><strong>${esc(byStudent(r.studentId)?.name)}</strong><span>${esc(r.place)}</span>
 <small>${dateLabel(r.time)} · ${r.review?'Проверено':'На проверке'} · ${gradeOf(r)} / 10</small></button>`).join('')||'<p>Здесь пока нет ответов.</p>'}</div></section><section id="review" hidden></section></div>`;
 $('statusFilter').value=filterStatus;
 $('classFilter').onchange=e=>{filterClass=e.target.value;filterStudent='';reviewsDesk()};
 $('studentFilter').onchange=e=>{filterStudent=e.target.value;reviewsDesk()};
 $('statusFilter').onchange=e=>{filterStatus=e.target.value;reviewsDesk()};
 function choose(row){
  if(!row)return;
  releasePlayback();
  pickedAnswer=row.id;
  for(const b of $('inbox').children)b.setAttribute('aria-pressed',String(b.dataset.review===row.id));
  const panel=$('review');panel.hidden=false;
  const assignment=entryById(schoolData.assignments,row.assignmentId);
  const source=assignment?entryById(schoolData.lessons,assignment.lessonId)?.source:row.scenarioId==='retell'?shortStory:'';
  reviewForm(panel,{...row,student:byStudent(row.studentId).name,source,lessonKind:assignment?entryById(schoolData.lessons,assignment.lessonId)?.kind:undefined},async review=>{
   await schoolApi('review',{id:row.id,review});await goDesk('reviews','Проверка сохранена. Ученик увидит её в дневнике.');
  });
 }
 teacher.querySelectorAll('[data-review]').forEach(b=>b.onclick=()=>{
  choose(entryById(visible,b.dataset.review));if(innerWidth<750)$('review').scrollIntoView();
 });
 choose(entryById(visible,pickedAnswer)||visible.find(r=>!r.review)||visible[0]);
}
