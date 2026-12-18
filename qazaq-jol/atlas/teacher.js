const teacher=$('teacher');
let teacherURL,teacherView=0,teacherUnlocked=false;
const demoRows=examples.map(([id,label,task,transcript,scores,kind,quote,tip],i)=>{
 const names=['Алия','Дамир','Мира','Дамир','Алия'];
 const issues={missing_landmark:[0],wrong_order:[1],missing_detail:[5],connectors:[2],success:[]};
 const prompts={
  'route-library':['Как дойти от школы до библиотеки?','Алдымен мектептен шық. Содан кейін саябаққа дейін түзу жүр де, оңға бұрыл. Соңында кітапханаға жетесің.'],
  'lost-backpack':['Опиши потерянный рюкзак','Менің рюкзагым көк. Онда сары жұлдыз бар. Ішінде кітап пен дәптер бар.'],
  'morning-story':['Расскажи, как проходит утро','Алдымен мен оянамын. Сосын жуынамын. Содан кейін таңғы ас ішемін. Мен мектепке барамын.']
 };
 return {id,student:names[i],studentId:names[i],place:prompts[task][0],example:prompts[task][1],transcript,
  demo:true,review:{transcript,scores,issues:issues[kind].map(index=>issueLabels[index]),tip,quote}};
});
function releasePlayback(){
 teacher.querySelector('audio')?.pause();
 if(teacherURL)URL.revokeObjectURL(teacherURL);
 teacherURL=null;
}
function teacherRoute(){
 const visible=teacherUnlocked&&location.hash==='#teacher';
 if(!visible){
  teacherUnlocked=false;
  if(['#teacher','#profile'].includes(location.hash)&&tab!==2)showTab(2);
 }
 teacher.hidden=!visible;
 window.scrollTo(0,0);
 $('journey').hidden=visible;
 if(visible){
  releaseStudentAudio();
  if(modal.open)modal.close();
  openTeacher();
 }else{
  teacherView++;
  releasePlayback();
  teacher.replaceChildren();
  if(tab===2)showMyAnswers();
  map.refresh();
 }
}
async function openTeacher(){
 const view=++teacherView;
 releasePlayback();
 teacher.innerHTML='<div class="desk"><header><a href="#student">← К ученику</a><b>Qazaq Jol</b>'+soundToggle()+'</header>'+
  '<h1>Проверка ответов</h1><p>Записи и оценки хранятся в этом браузере на этом устройстве.</p>'+
  '<div class="switch"><button id="realTab">Ответы учеников</button><button id="demoTab">Примеры разбора</button></div>'+
  '<div id="journal" aria-live="polite">Загружаем работы…</div></div>';
 const journal=$('journal');
 let rows=[],unavailable=false;
 try{rows=(await loadAttempts()).sort((a,b)=>b.time-a.time)}catch{unavailable=true}
 if(view!==teacherView)return;
 function render(demo){
  releasePlayback();
  $('realTab').setAttribute('aria-pressed',String(!demo));
  $('demoTab').setAttribute('aria-pressed',String(demo));
  const list=demo?demoRows:rows;
  if(!list.length){
   journal.innerHTML='<section class="empty">'+saiga('card')+'<h2>'+(unavailable?'Хранилище недоступно':'Пока нет записей')+'</h2>'+
    '<p>'+(unavailable?'Разреши браузеру сохранять данные и перезагрузи страницу.':'Выбери профиль ученика, открой задание на карте или в разделе «Разговор» и сохрани голосовой ответ. Запись появится здесь.')+'</p>'+
    '<button id="demoStart">Посмотреть примеры проверки</button></section>';
   $('demoStart').onclick=()=>render(true);
   return;
  }
  const people=new Map([...list].reverse().map(row=>[row.studentId,row.student]));
  journal.innerHTML=(demo?'<p class="note">Учебные примеры с готовыми расшифровками. Изменения действуют до перезагрузки страницы.</p>':'')+
   '<div class="filters"><label>Ученик<select id="studentFilter"><option value="">Весь класс</option>'+
    [...people].map(([id,name])=>'<option value="'+esc(id)+'">'+esc(name)+'</option>').join('')+
    '</select></label><label>Показать<select id="statusFilter"><option value="all">Все ответы</option><option value="pending">На проверке</option><option value="reviewed">Проверенные</option></select></label></div>'+
   '<section id="report"></section><div class="workbench"><section><h2>Ответы</h2><div id="inbox"></div></section><section id="review"></section></div>';
  const inbox=$('inbox'),panel=$('review');
  let picked;
  function redraw(preferred){
   const scope=list.filter(row=>!$('studentFilter').value||row.studentId===$('studentFilter').value);
   const state=$('statusFilter').value;
   const visible=scope.filter(row=>state==='all'||(state==='pending'?!row.review:!!row.review));
   $('report').innerHTML=classReport(scope);
   inbox.innerHTML=visible.map((row,i)=>'<button data-index="'+i+'"><strong>'+esc(row.student)+'</strong><span>'+esc(row.place)+'</span><small>'+
    (row.review?'Проверено · '+reviewScore(row.review):'На проверке')+(row.time?' · '+new Date(row.time).toLocaleString('ru',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'')+'</small></button>').join('')||'<p>Подходящих ответов нет.</p>';
   function choose(row){
    picked=row;
    releasePlayback();
    for(const button of inbox.children)button.setAttribute('aria-pressed',String(visible[Number(button.dataset.index)]===row));
    if(!row){panel.hidden=true;panel.replaceChildren();return}
    panel.hidden=false;
    reviewForm(panel,row,async review=>{
     if(!demo)await saveReview(row,review);
     row.review=review;
     if(!panel.isConnected||picked!==row)return;
     redraw(row);
     $('saved').textContent=demo?'Пример обновлён.':'Проверка сохранена. Ученик увидит её в профиле, в разделе «Мои ответы».';
    });
   }
   inbox.onclick=e=>{
    const button=e.target.closest('[data-index]');
    if(button){
     choose(visible[Number(button.dataset.index)]);
     if(innerWidth<750)panel.scrollIntoView({block:'start'});
    }
   };
   choose(visible.includes(preferred)?preferred:visible.find(row=>!row.review)||visible[0]);
  }
  $('studentFilter').onchange=()=>redraw();
  $('statusFilter').onchange=()=>redraw();
  redraw();
 }
 $('realTab').onclick=()=>render(false);
 $('demoTab').onclick=()=>render(true);
 render(false);
}
function classReport(rows){
 const checked=rows.filter(row=>row.review);
 const counts=issueLabels.map(issue=>[issue,checked.filter(row=>row.review.issues.includes(issue)).length])
  .filter(([,n])=>n).sort((a,b)=>b[1]-a[1]);
 return (schoolMode?'':'<div class="metrics"><span>Учеников<b>'+new Set(rows.map(row=>row.studentId)).size+'</b></span><span>На проверке<b>'+
  (rows.length-checked.length)+'</b></span><span>Проверено<b>'+checked.length+'</b></span></div>')+
  '<details class="patterns" open><summary>Что стоит повторить</summary>'+
  (counts.length?'<p>Ошибки в проверенных ответах</p>'+counts.map(([name,n])=>'<div class="trend"><span>'+esc(name)+'</span><progress value="'+n+'" max="'+checked.length+'"></progress><b>'+n+' из '+checked.length+'</b></div>').join(''):
   '<p>'+(checked.length?'Ошибок в речи пока не отмечено.':'После проверки здесь появятся частые ошибки в речи.')+'</p>')+
  '</details><p id="saved" role="status"></p>';
}
async function reviewForm(panel,row,submit){
 const review=row.review||(schoolMode?{...row.auto,issues:[]}:null);
 panel.innerHTML='<h2>'+esc(row.student)+'</h2><p>'+esc(row.place)+'</p>'+
  (row.destination?'<b>Цель — '+esc(row.destination)+'</b>':'')+
  (row.prompt?'<p>'+esc(row.prompt)+'</p>':'')+
  (row.source||row.example?'<div class="reference"><small>'+(row.source?'Текст для пересказа':'Пример ответа')+'</small><strong lang="kk">'+esc(row.source||row.example)+'</strong></div>':'')+
  (schoolMode?'<p>Предварительная оценка · '+row.auto.grade+' / 10</p>'+languageHelp(row.auto):'')+
  (row.demo?'<p>Текстовый пример · '+esc(review.quote||'')+'</p>':'<div id="playback">Загружаем запись…</div>')+

  '<form id="grade"><label>Что сказал ученик<textarea name="transcript" lang="kk" rows="2" placeholder="Запиши услышанную фразу">'+esc(review?.transcript??row.transcript)+'</textarea></label>'+
  '<fieldset><legend>Оценка</legend><p>0 — пока не получилось, 1 — частично, 2 — получилось.</p>'+
  criteriaLabels.map((label,i)=>'<div class="criterion"><span>'+label+'</span><div>'+[0,1,2].map(score=>
   '<label><input type="radio" name="score'+i+'" required value="'+score+'" '+(review?.scores[i]===score?'checked':'')+'><span>'+score+'</span></label>').join('')+'</div></div>').join('')+
  '</fieldset><fieldset><legend>Что исправить</legend><p>Отметь ошибки, которые слышны на записи. Если всё верно, оставь поля пустыми.</p><div class="checks">'+
  (row.scenarioId&&row.scenarioId!=='library'&&!['map','route'].includes(row.lessonKind)?issueLabels.slice(1):issueLabels).map(label=>'<label><input type="checkbox" name="issue" value="'+label+'" '+(review?.issues.includes(label)?'checked':'')+'>'+label+'</label>').join('')+
  '</div></fieldset><label>Совет ученику<textarea name="tip" required maxlength="800" rows="3" placeholder="Что получилось и что попробовать в следующий раз?">'+esc(review?.tip)+'</textarea></label>'+
  (schoolMode?'<label>Итоговая оценка из 10 <input type="number" name="grade" min="1" max="10" required value="'+review.grade+'"></label>':'')+
  '<button class="save">Сохранить проверку</button><p role="status"></p></form>';
 const form=panel.querySelector('form');
 if(schoolMode){
  if(row.review&&row.review.teacherId!==schoolData.user.id){
   for(const field of form.elements)field.disabled=true;
   form.querySelector('[role=status]').textContent='Работу уже проверил другой учитель.';
  }
  form.onchange=e=>{
   if(e.target.type==='radio'){
    const total=criteriaLabels.reduce((sum,_,i)=>sum+Number(form.elements['score'+i].value),0);
    form.elements.grade.value=Math.max(1,Math.round(total*10/6));
   }
  };
 }
 form.onsubmit=async event=>{
  event.preventDefault();
  const fields=new FormData(form);
  const tip=fields.get('tip').trim();
  if(!tip){form.elements.tip.focus();return}
  const button=form.querySelector('button');
  button.disabled=true;
  try{
   await submit({...(schoolMode?{grade:Number(fields.get('grade'))}:{}),time:Date.now(),tip,transcript:fields.get('transcript').trim(),scores:criteriaLabels.map((_,i)=>Number(fields.get('score'+i))),issues:fields.getAll('issue'),quote:review?.quote});
   if($('saved'))$('saved').scrollIntoView({block:'center'});
  }catch{
   form.querySelector('[role=status]').textContent='Не удалось сохранить. Проверь хранилище или обнови страницу, если работу уже проверили в другой вкладке.';
   button.disabled=false;
  }
 };
 if(row.demo)return;
 const slot=panel.querySelector('#playback');
 try{
  const audio=schoolMode?await schoolApi('audio',{id:row.id}):await loadAudio(row.id);
  if(!slot.isConnected)return;
  teacherURL=URL.createObjectURL(audio);
  const player=new Audio(teacherURL);
  player.controls=true;
  player.onerror=()=>{slot.textContent='Браузер не может воспроизвести эту запись.'};
  slot.replaceChildren(player);
 }catch{slot.textContent='Не удалось открыть запись.'}
}
