import {decode} from './audio.js'
const $=id=>document.getElementById(id)
let token, tasks, criteria
async function api(path, data){
  const binary=data instanceof Int16Array
  const headers={'X-Soyle':'1','Authorization':'Bearer '+token}
  if (data) headers['Content-Type']=binary?'application/octet-stream':'application/json'
  const response=await fetch('/api/'+path,{headers,method:data?'POST':'GET',body:binary?data:JSON.stringify(data)})
  const result=await response.json()
  if(!response.ok) throw Error(result.detail)
  return result
}
function renderTask(){
  const task=tasks[$('task').value]
  $('prompt').textContent=task.prompt
  $('examples').replaceChildren()
  $('text').value=task.examples[0][1]
  $('file').value=''
  $('report').textContent='Выберите вариант и отправьте запрос для сравнения.'
  $('error').textContent=''
  for(const [label,text] of task.examples){
    const b=document.createElement('button')
    b.textContent=label
    b.onclick=()=>{$('text').value=text}
    $('examples').append(b)
  }
}
$('login').onsubmit=async event=>{
  event.preventDefault()
  token=$('key').value.trim()
  try{
    ;({tasks,criteria}=await api('tasks'))
    $('key').value=''
    $('gate').hidden=true
    $('bench').hidden=false
    for(const [id,t] of Object.entries(tasks)) $('task').add(new Option(t.title,id))
    renderTask()
  } catch(e){$('error').textContent=e.message}
}
function line(tag,text,cls=''){
  const el=document.createElement(tag)
  el.className=cls
  el.textContent=text
  $('report').append(el)
}
async function evaluate(mode){
  const controls=document.querySelectorAll('#bench input,#bench button,#bench textarea,#bench select')
  controls.forEach(el=>el.disabled=true)
  $('error').textContent=''
  $('report').textContent='Ждём ответ модели…'
  try{
    if(mode==='audio' && !$('file').files.length) throw Error('Выберите файл.')
    const data=mode==='audio'?await decode($('file').files[0]):{text:$('text').value}
    const {model,result,rules,ms}=await api('evaluate/'+$('task').value+'/'+mode,data)
    $('report').replaceChildren()
    line('small',model+' · '+ms+' мс')
    line('h3','Расшифровка и фрагмент')
    line('p',result.text)
    line('blockquote',result.quote)
    line('h3','Баллы · Gemini / правила')
    criteria.forEach((c,i)=>line('div',c+' · '+result.scores[i]+' / '+rules.scores[i],'score'))
    line('div','Gemini · '+result.kind+' — '+result.tip,'tip')
    line('p','Правила · '+rules.kind+' — '+rules.tip)
    if(mode==='audio') $('text').value=result.text
  }catch(e){$('report').textContent=e.message}
  finally{controls.forEach(el=>el.disabled=false)}
}
$('task').onchange=renderTask
$('send').onclick=()=>evaluate('text')
$('audio').onclick=()=>evaluate('audio')
$('exit').onclick=()=>location.reload()
