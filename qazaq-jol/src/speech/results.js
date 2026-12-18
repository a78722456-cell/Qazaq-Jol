const knownHighlights = {
  route:['school','park','crossroad','library'],
  description:['star','book','notebook'],
  sequence:['wake','wash','eat','go']
}
function fault(code){
  return Object.assign(new Error(code),{code})
}
function validateResult(raw,a,max){
  if(!raw || typeof raw!=='object' || Array.isArray(raw)) throw fault('INVALID_RESULT')
  if(raw.attemptId!==a.attemptId || raw.taskId!==a.taskId) throw fault('STALE_RESULT')
  const {feedback:f,transcript,scores}=raw
  const string = v=>typeof v==='string' && v.trim().length>0
  if(!string(transcript) || !string(f?.kind) || !string(f.tip) ||
     (f.quote!=null && typeof f.quote!=='string') ||
     (f.highlightIds!=null && (!Array.isArray(f.highlightIds)||!f.highlightIds.every(string)))) throw fault('INVALID_RESULT')
  const clean = {}
  for(const key of Object.keys(criteria)){
    const value = scores?.[key]
    if(value!==null && (!Number.isInteger(value) || value<0 || value>max)) throw fault('INVALID_RESULT')
    clean[key]=value
  }
  const allowed=knownHighlights[findTask(a.taskId).type]
  return {attemptId:a.attemptId,taskId:a.taskId,transcript,scores:clean,max,
    feedback:{kind:f.kind,tip:f.tip,quote:f.quote||'',highlightIds:(f.highlightIds||[]).filter(id=>allowed.includes(id))}}
}
// Подсвечиваем только единственное точное вхождение, ограниченное границами слов.
function quoteHtml(text,quote){
  const index = text.indexOf(quote)
  const end = index+quote.length
  const word = c=>!!c && /[\p{L}\p{M}\p{N}]/u.test(c)
  if(!quote.trim() || index<0 || text.indexOf(quote,index+1)>=0 ||
    (word(text[index-1])&&word(quote[0])) || (word(text[end])&&word(quote.at(-1)))){
    return escapeText(text)+'<small>Фрагмент недоступен.</small>'
  }
  return escapeText(text.slice(0,index))+'<mark>'+escapeText(quote)+'</mark>'+escapeText(text.slice(end))
}
function resultView(r,prev,demo,allowRetry){
  const {transcript,scores,max,feedback:f}=r
  const good=f.kind==='success'
  const compare=prev && prev.taskId===r.taskId && prev.max===max && !demo
  const lines=Object.entries(criteria).map(([key,label])=>{
    const change = compare && prev.scores[key]!=null && scores[key]!=null ? scores[key]-prev.scores[key] : 0
    return `<div class="score"><span>${label}</span>
      ${change?`<small title="К прошлой попытке">${change>0?'+':''}${change}</small>`:''}
      <b>${scores[key]==null?'Нет данных':scores[key]+' / '+max}</b></div>`
  }).join('')
  const quote=quoteHtml(transcript,f.quote)
  return `<div class="result ${good?'good':''}">
    <h3>Расшифровка</h3>
    <p lang="kk" class="transcript">${quote}</p>
    ${f.kind==='missing_landmark' && quote.includes('<mark>')?'<small>Выделено место, где можно дополнить рассказ.</small>':''}
    <div class="scores">${lines}</div>
    ${compare?'<small>Изменения указаны относительно прошлой попытки.</small>':''}
    <div class="tip"><strong>${icon('light')}${good?'Для практики':'Подсказка'}</strong>${escapeText(f.tip)}</div>
    ${allowRetry?`<button class="main" data-act="retry">${icon('reset')}Ответить ещё раз</button>`:''}
  </div>`
}
