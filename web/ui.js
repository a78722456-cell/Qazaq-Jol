import {record, decode} from './audio.js'
const $ = id => document.getElementById(id)
const icon = name => `<svg aria-hidden="true"><use href="#${name}"/></svg>`
const esc = text => String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const showError = err => $('error').textContent = err?.message || ''
window.addEventListener('unhandledrejection', event => showError(event.reason))
let tasks, criteria, current='route', key='', audioUrl, previous, version=0
const box = $('answer'), desk = $('desk')
const task = () => tasks[current]
const revoke = () => { if (audioUrl) URL.revokeObjectURL(audioUrl); audioUrl=null }
function lock(value) {
  document.querySelectorAll('#tabs button,nav button').forEach(b => b.disabled=value)
}
async function api(path, method='GET', data) {
  showError()
  const binary = data instanceof Int16Array
  const headers = {'X-Soyle':'1'}
  if (path.startsWith('class')) headers.Authorization = 'Bearer ' + key
  if (data) headers['Content-Type'] = binary ? 'application/octet-stream' : 'application/json'
  const r = await fetch('/api/'+path, {method,headers,body:binary?data:JSON.stringify(data)})
  if (!r.ok) throw Error((await r.json()).detail || 'Ошибка запроса')
  return path.endsWith('/wav') ? r.blob() : r.json()
}
function switchMode(teacher) {
  revoke()
  version++
  showError()
  key=''
  previous=null
  $('practice').hidden = teacher
  desk.hidden = !teacher
  desk.replaceChildren()
  $('student').classList.toggle('selected',!teacher)
  $('teacher').classList.toggle('selected',teacher)
  select(current)
  if (teacher) login()
}
function select(id) {
  current=id
  previous=null
  const entries = Object.entries(tasks)
  $('tabs').innerHTML = entries.map(([k,t],i) =>
    `<button class="${id===k?'active':''}" data-id="${k}"><span>0${i+1}</span>${t.title}</button>`).join('')
  for (const b of $('tabs').children) b.onclick=()=>select(b.dataset.id)
  const t=task()
  $('number').textContent='Задание 0'+(Object.keys(tasks).indexOf(id)+1)+' / 03'
  $('prompt').textContent=t.prompt
  $('translation').textContent=t.ru
  $('figure').innerHTML = id==='route'
    ? '<img src="route.svg" alt="От школы прямо до парка, затем направо к библиотеке">'
    : '<div class="steps">'+t.steps.map((s,i)=>`<div lang="kk"><span>${(id==='tea'?['♨️','🫖','🍵']:['🏡','🥣','📖'])[i]}</span>${s}</div>`).join(' → ')+'</div>'
  ready()
}
function ready(err) {
  revoke()
  lock(false)
  showError(err)
  const wave=Array.from({length:61},(_,i)=>{
    const h = Math.round(4+(1-Math.abs(i-30)/31)*Math.abs(Math.sin(i*1.9)*Math.cos(i*.25))*58)
    return `<rect x="${i*5}" y="${32-h/2}" width="3" height="${h}" rx="1.5"/>`
  }).join('')
  box.innerHTML=`<div class="row"><h2>Твой ответ</h2><small>${icon('clock')} до 60 сек</small></div>
  <div class="studio"><svg viewBox="0 0 303 64" class="wave">${wave}</svg>
  <div id="time">00:00</div><p id="hint">Нажми на микрофон и говори по-казахски</p></div>
  <button id="record" class="primary">${icon('mic')} Начать запись</button>
  <div class="alternatives"><button id="type">${icon('key')} Ввести текст</button>
  <label>Загрузить аудио<input type="file" id="file" accept="audio/*"></label></div>
  <div class="examples"><h3>Текстовые примеры</h3>
  ${task().examples.map(([name],i)=>`<button data-example="${i}">${name}</button>`).join('')}</div>`
  $('type').onclick=()=>edit()
  box.querySelectorAll('[data-example]').forEach(b=>b.onclick=()=>edit({text:task().examples[b.dataset.example][1]}))
  $('file').onchange=async e=>{
    const file=e.target.files[0]
    if (!file) return
    lock(true)
    box.innerHTML='<p>Читаю аудио…</p>'
    try { await recognize(await decode(file),file) } catch(err){ ready(err) }
  }
  $('record').onclick=async()=>{
    lock(true)
    const btn=$('record')
    box.querySelectorAll('button,input').forEach(b=>b.disabled=true)
    try {
      const stop=await record(s=> $('time').textContent=s>=60?'01:00':'00:'+String(s).padStart(2,'0'),recognize,ready)
      btn.disabled=false
      btn.innerHTML='■ &nbsp; Остановить запись'
      btn.classList.add('stop')
      box.querySelector('.studio').classList.add('live')
      $('hint').textContent='Идёт запись. Останови, когда закончишь.'
      btn.onclick=()=>{ btn.disabled=true; stop() }
    } catch {ready(Error('Микрофон недоступен. Разреши доступ или загрузи аудио.'))}
  }
}
async function recognize(pcm,blob) {
  box.innerHTML='<h2>Распознаю речь…</h2><p>Аудио обрабатывается на этом устройстве.</p>'
  const data = await api('audio','POST',pcm)
  audioUrl=URL.createObjectURL(blob)
  edit(data)
}
function edit({text='',draft,note,ms}={}) {
  lock(false)
  showError()
  box.innerHTML=`<h2>${draft?'Проверь расшифровку':'Ответ на казахском'}</h2>
  ${draft?`<audio controls src="${audioUrl}"></audio><p>${note || 'Исправь слова, если модель ошиблась.'} · ${ms} мс</p>`:''}
  <textarea aria-label="Ответ на казахском" maxlength="1500" lang="kk" placeholder="Алдымен…"></textarea>
  <p>После проверки ответ появится у учителя.</p>
  <button class="primary" id="send">Проверить ответ →</button><button class="secondary" id="back">Вернуться</button>`
  const input=box.querySelector('textarea')
  input.value=text
  input.focus()
  $('back').onclick=()=>ready()
  $('send').onclick=async()=>{
    if (!input.value.trim()) return showError(Error('Введи ответ.'))
    lock(true)
    $('send').disabled=$('back').disabled=true
    try { result(await api('answers','POST',{task:current,text:input.value,draft})) }
    catch(e){showError(e);$('send').disabled=$('back').disabled=false}
    finally {lock(false)}
  }
}
function highlight(r) {
  const at=r.text.indexOf(r.quote)
  return esc(r.text.slice(0,at))+'<mark>'+esc(r.quote)+'</mark>'+esc(r.text.slice(at+r.quote.length))
}
function result(r) {
  revoke()
  box.innerHTML=`<div class="row"><h2>Разбор ответа</h2><small>Автопроверка</small></div>
    <blockquote lang="kk">${highlight(r)}</blockquote>
    ${criteria.map((c,i)=>`<div class="score row">${c}<strong>${previous ? previous[i]+' → ':''}${r.scores[i]} / 2</strong></div>`).join('')}
    <div class="tip"><strong>${r.kind}</strong><p>${r.tip}</p></div>
    <button class="primary" id="again">Попробовать ещё раз</button>`
  previous=r.scores
  $('again').onclick=()=>ready()
}
function login(){
  desk.innerHTML=`<article class="login"><h2>Вход для учителя</h2><p>Ключ указан в терминале при запуске сервера.</p>
  <form><input type="password" required aria-label="Ключ учителя" placeholder="Ключ учителя"><button class="primary">Открыть сводку</button></form></article>`
  desk.querySelector('form').onsubmit=async e=>{
    e.preventDefault()
    key=desk.querySelector('input').value.trim()
    await overview()
  }
}
async function overview(uid){
  const v=++version
  const data=await api('class')
  if(v!==version)return
  revoke()
  desk.innerHTML=`<div class="row"><h1>Сводка по классу</h1><button id="exit">Выйти</button></div>
  <p>Ответов за сессию — ${data.count}. Считаем все попытки, включая текстовые.</p>
  <h3>Сколько ответов получили меньше 2 баллов</h3>
  <div class="metrics">${criteria.map((c,i)=>`<div>${c}<strong>${data.weak[i]} из ${data.count}</strong></div>`).join('')}</div>
  <p>По автопроверке · ${Object.entries(data.issues).map(([k,n])=>k+' — '+n).join(' · ') || 'Пока нет замечаний'}</p>
  <div class="grid"><article><div class="row"><h2>Ответы</h2><button id="refresh">Обновить</button></div>
  <div id="list"></div><button id="clear">Очистить сессию</button></article><article id="review">Выберите ответ для проверки.</article></div>`
  $('exit').onclick=()=>switchMode(false)
  $('refresh').onclick=()=>overview()
  $('clear').onclick=async()=>{
    if(confirm('Удалить все ответы и аудиозаписи этой сессии?')) {await api('class','DELETE');await overview()}
  }
  data.items.forEach((r,i)=>{
    const b=document.createElement('button')
    b.innerHTML=`<strong>№ ${data.count-i} · ${tasks[r.task].title}</strong> ${r.audio?'Аудио':'Текст'} ${r.reviewed?'✓':''}<p>${esc(r.text.slice(0,72))}</p>`
    b.onclick=()=>review(r,b)
    $('list').append(b)
  })
  const index=data.items.findIndex(r=>r.id===uid)
  $('list').children[Math.max(0,index)]?.click()
}
async function review(r,b) {
  const v=++version
  revoke()
  showError()
  const panel=$('review')
  for (const item of $('list').children) item.classList.toggle('active',item===b)
  panel.innerHTML=`<h2>Проверка ответа</h2>${r.audio?'<audio controls></audio>':''}
  <label>Расшифровка<textarea maxlength="1500">${esc(r.text)}</textarea></label>
  ${criteria.map((c,i)=>`<label class="row">${c}<select>${[0,1,2].map(n=>`<option ${n===r.scores[i]?'selected':''}>${n}</option>`).join('')}</select></label>`).join('')}
  <label>Подсказка<textarea maxlength="400">${esc(r.tip)}</textarea></label>
  <button class="primary" id="save">Сохранить мои баллы и подсказку</button>
  <button class="secondary" id="recalc">Сохранить текст и пересчитать</button>`
  const save=async manual=>{
    const [text,tip]=panel.querySelectorAll('textarea')
    const scores=Array.from(panel.querySelectorAll('select'),s=>Number(s.value))
    await api('class/'+r.id,'PATCH',manual?{text:text.value,scores,tip:tip.value}:{text:text.value})
    if (v===version) await overview(r.id)
  }
  $('save').onclick=()=>save(true)
  $('recalc').onclick=()=>save(false)
  if(r.audio){
    const blob=await api('class/'+r.id+'/wav')
    if(v!==version)return
    audioUrl=URL.createObjectURL(blob)
    panel.querySelector('audio').src=audioUrl
  }
}
;({tasks,criteria}=await api('tasks'))
$('student').onclick=()=>switchMode(false)
$('teacher').onclick=()=>switchMode(true)
select(current)
