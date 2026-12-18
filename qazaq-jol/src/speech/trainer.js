let serial=0
const mounted=new WeakMap()
function mount(element,options={}){
  if(!(element instanceof Element)) throw fault('INVALID_ELEMENT')
  if(mounted.has(element)) throw fault('ALREADY_MOUNTED')
  const {recordingMode='internal',maxScore=2,hideNavigation=false,brandName='QazaqSpeak',
    onTaskChange,onAttempt,onRequestRecording,demoMode=false}=options
  const external=recordingMode==='external'
  if(!['internal','external'].includes(recordingMode) || !Number.isSafeInteger(maxScore) || maxScore<=0 ||
    (options.initialTaskId!=null && !findTask(options.initialTaskId)) ||
    [onAttempt,onRequestRecording,onTaskChange].some(fn=>fn!=null && typeof fn!=='function')) throw fault('INVALID_OPTIONS')

  const host=document.createElement('div')
  element.append(host)
  const root=host.attachShadow({mode:'open'})
  const $=selector=>root.querySelector(selector)
  const history=options.history||new Map(),counts=options.counts||new Map(),recorded=new Set()
  let task=null,state,scene,translated=false,words=false,destroyed=false,demo=null
  let phase='idle',active=null,mic,controller,url='',message='',result=null
  const currentFeedback=()=>result?.feedback
  const unsafe=()=>!!active || phase==='asking'
  const confirmLeave=()=>!unsafe() || window.confirm('Текущая попытка будет потеряна. Продолжить?')
  function unload(e){
    if(unsafe()){ e.preventDefault(); e.returnValue='' }
  }
  function getContext(){
    if(!task || destroyed || demo) return null
    const {taskId,taskVersion,promptKk,promptRu,expectedContent,extraKk,extraRu}=task
    const sceneState=task.type==='sequence'?{order:state.order}:state
    return copy({...options.journey,taskId,taskVersion,promptKk,promptRu,extraKk,extraRu,sceneState,expectedContent,criteria,maxScore})
  }
  function release(){
    mic?.dispose()
    mic=null
    controller?.abort()
    controller=null
    active=null
    $('audio')?.pause()
    if(url) URL.revokeObjectURL(url)
    url=''
    message=''
    phase='idle'
    result=null
  }
  function cards(){
    return `<div class="intro"><div><h1>Выбери задание</h1>
      <p>Рассмотри картинки и запиши ответ на казахском языке.</p></div>${plane}</div>
      <div class="cards">${tasks.map((t,i)=>{
        const done=recorded.has(t.taskId)
        const attempted=counts.has(t.taskId)
        return `<article class="card"><div class="cover">${covers[i]()}<span>0${i+1}</span></div>
          <div class="cardbody"><h2 lang="kk">${escapeText(t.title)}</h2>
          <p>${escapeText(t.summary)}</p>
          <div class="meta"><span>${icon('time')}до 1 мин</span><span class="${done?'done':''}">${done?'Попытка записана':attempted?'Начато':'Не начато'}</span></div>
          <button class="main" data-task="${t.taskId}" aria-label="Открыть задание ${i+1} — ${escapeText(t.title)}">${done?'Открыть':'Начать'}${icon('arrow')}</button></div></article>`
      }).join('')}</div>`
  }
  function header(){
    if(hideNavigation) return ''
    const logo=brandName==='QazaqSpeak'?'Qazaq<span>Speak</span>':escapeText(brandName)
    return `<header><div class="head wrap"><div class="logo">
      <svg aria-hidden="true" width="42" height="42" viewBox="0 0 44 44">
        <path d="M1 16Q1 2 16 2H28Q43 2 43 16V25Q43 38 29 38H18L8 43V36Q1 34 1 24Z" fill="var(--teal)"/>
        <path d="M11 18v5m7-11v16m7-19v22m7-16v10" stroke="white" stroke-width="3.3" stroke-linecap="round"/></svg>
      <b>${logo}</b></div><div class="grade">${icon('hat')}7 класс</div>
      ${demoMode?'<slot name="tools"></slot>':''}</div></header>
      ${demoMode?'<slot name="panel"></slot>':''}`
  }
  function instructions(){
    const t=task
    const extra=t.extraKk?`<p class="extra">${t.type==='description'?'<small>Сотрудник бюро находок спрашивает</small>':''}<span lang="kk">${escapeText(t.extraKk)}</span></p>`:''
    const prompt=`<p class="prompt" lang="kk">${escapeText(t.promptKk)}</p>${extra}
      ${translated?`<p class="translation">${escapeText([t.promptRu,t.extraRu].filter(Boolean).join('. '))}</p>`:''}`
    if(demo) return prompt
    return `${prompt}
      <button data-act="words" aria-expanded="${words}">${icon('words')}Опорные слова${icon('down')}</button>
      ${words?`<dl>${t.words.map(([kk,ru])=>`<div><dt lang="kk">${escapeText(kk)}</dt><dd>${escapeText(ru)}</dd></div>`).join('')}</dl>`:''}`
  }
  function taskView(){
    return `${demo?'<div class="banner" role="status">Демонстрационный пример • разбор подготовлен заранее</div>':''}
      <div class="task-title">
        ${hideNavigation?'':`<button data-act="back" aria-label="К заданиям">${icon('back')}</button><small>${tasks.indexOf(task)+1} из ${tasks.length}</small>`}
        <h1 lang="kk">${escapeText(task.title)}</h1>
        <button class="translate" data-act="translate" aria-expanded="false">${icon('translate')}<span>Показать перевод</span></button>
      </div>
      <div class="layout">
        <section class="scene" aria-label="Иллюстрация задания"></section>
        <section class="side" aria-label="Устный ответ">
          <div class="guide">${instructions()}</div>
          <div class="rec" aria-live="polite"></div>
        </section>
      </div>`
  }
  function render(){
    root.innerHTML=`<style>${styles}</style><div class="app ${demo?'showcase':''} ${hideNavigation?'embedded':''}" lang="ru">
      ${header()}<main class="wrap">${task?taskView():cards()}</main></div>`
    if(task){
      scene=sceneController($('.scene'),task,state,currentFeedback,()=>translated)
      updateRecorder()
    }
  }
  function go(next,sample=null){
    if(destroyed || !confirmLeave()) return false
    scene?.dispose()
    scene=null
    release()
    task=next
    demo=sample
    words=translated=false
    if(task){
      state=initialScene(task,demo)
      if(options.order && task.type==='sequence' && !demo)state.order=[...options.order]
      if(options.translate&&!demo)translated=true
      if(demo){
        result=demo
        phase='result'
      }
    }
    render()
    if(translated){
      const b=$('[data-act=translate]')
      b.setAttribute('aria-expanded','true')
      b.querySelector('span').textContent='Скрыть перевод'
    }
    if(!demo) onTaskChange?.(getContext())
    if(!hideNavigation && host.getBoundingClientRect().top < -1) host.scrollIntoView({block:'start'})
    return true
  }
  function openTask(id){
    const next=findTask(id)
    if(!next) throw fault('UNKNOWN_TASK')
    return go(next)
  }
  function makeAttempt(){
    const taskId=task.taskId
    const attemptNumber=(counts.get(taskId)||0)+1
    counts.set(taskId,attemptNumber)
    const attemptId=globalThis.crypto?.randomUUID?.() || [Date.now(),++serial,Math.random().toString(36).slice(2)].join('-')
    active={taskId,attemptId,attemptNumber,context:getContext()}
    if(options.journey)active.context.currentAttemptId=attemptId
    return copy(active)
  }
  function beginExternalAttempt(){
    if(!external || !task || destroyed || demo || active) throw fault('NOT_READY')
    release()
    const snapshot=makeAttempt()
    phase='external'
    scene.paint()
    updateRecorder()
    return snapshot
  }
  function button(act,label,key,primary=false){
    return `<button class="${primary?'main':''}" data-act="${act}">${icon(key)}${label}</button>`
  }
  function updateRecorder(focus){
    options.phaseChange?.(phase,active?.attemptId||null)
    const panel=$('.rec')
    if(!panel) return
    panel.querySelector('audio')?.pause()
    const prev=history.get(task.taskId)
    let body=''
    if(phase==='result'){
      body=resultView(result,prev,demo,true)
      if(!demo && url) body+='<audio controls aria-label="Прослушать запись"></audio>'
    } else if(external){
      if(onRequestRecording && !active) body=button('external','Начать запись','mic',true)
    } else if(phase==='asking'){
      body='<strong>Разреши доступ к микрофону</strong>'+button('cancel','Отменить','close')
    } else if(phase==='recording' || phase==='finishing'){
      body=phase==='finishing'?'<strong>Завершаем запись…</strong>':
        '<div class="timer"><i></i>Идёт запись <time aria-live="off">00:00 / 01:00</time></div>'+button('stop','Остановить','stop',true)
    } else if(phase==='sending'){
      body='<strong role="status">Проверяем ответ…</strong>'+button('abort','Отменить проверку','close')
    } else if(phase==='ready'){
      body=`<strong>${onAttempt?'Прослушать запись':'Запись готова. Проверка пока не подключена'}</strong>
        <audio controls aria-label="Прослушать запись"></audio>
        ${onAttempt?button('send','Отправить на проверку','arrow',true):''}
        ${button('redo','Перезаписать','reset')}`
    } else {
      body='<div class="timer">Устный ответ <time>00:00 / 01:00</time></div>'+button('record','Начать запись','mic',true)
    }
    if(!demo && prev && phase==='idle') body+='<details><summary>Предыдущий результат</summary>'+resultView(prev,null,false,false)+'</details>'
    panel.innerHTML=(message?`<div class="notice">${escapeText(message)}</div>`:'')+body
    if(url && panel.querySelector('audio')){
      const player=panel.querySelector('audio')
      player.src=url
      if(!onAttempt && phase==='ready'){
        const id=active.attemptId
        player.onended=()=>{if(active?.attemptId===id)options.listened?.(id)}
      }
    }
    if(focus) panel.querySelector('[data-act="'+focus+'"]')?.focus({preventScroll:true})
  }
  function start(){
    if(external || demo || phase!=='idle') return
    phase='asking'
    message=''
    updateRecorder('cancel')
    mic=capture({
      started(){
        makeAttempt()
        phase='recording'
        updateRecorder('stop')
      },
      tick(ms){ const time=$('time'); if(time) time.textContent=clock(ms)+' / 01:00' },
      finishing(){phase='finishing'; updateRecorder()},
      failed(reason){
        active=null
        message=reason
        phase='idle'
        updateRecorder('record')
      },
      ready(audio,reason){
        Object.assign(active,audio)
        recorded.add(task.taskId)
        url=URL.createObjectURL(audio.audioBlob)
        phase='ready'
        message=reason
        updateRecorder('send')
      }
    })
    mic.begin()
  }
  function accept(raw){
    if(options.journey && ['cityId','routeId','stopId'].some(k=>raw?.[k]!==options.journey[k]))throw fault('STALE_RESULT')
    const checked=validateResult(raw,active,maxScore)
    active=null
    controller=null
    result=checked
    phase='result'
    message=''
    scene.paint()
    updateRecorder()
    history.set(task.taskId,checked)
    options.accepted?.(checked)
    return true
  }
  function showResult(raw){
    if(!external || destroyed || !active || phase!=='external') return false
    if(raw?.attemptId!==active.attemptId || raw?.taskId!==active.taskId) return false
    if(options.journey && ['cityId','routeId','stopId'].some(k=>raw?.[k]!==options.journey[k]))return false
    return accept(raw)
  }
  async function send(){
    if(phase!=='ready'|| !onAttempt || !active) return
    const token=controller=new AbortController()
    phase='sending'
    message=''
    updateRecorder('abort')
    try {
      const raw=await onAttempt({...active,context:copy(active.context)},token.signal)
      if(controller===token && !token.signal.aborted) accept(raw)
    } catch {
      if(controller!==token || token.signal.aborted) return
      controller=null
      phase='ready'
      message='Не удалось получить результат. Запись сохранена в этой вкладке. Попробуй отправить её снова.'
      updateRecorder('send')
    }
  }
  function cancelAttempt(){
    if(destroyed || demo || !task) return false
    if(phase==='sending'){
      controller.abort()
      controller=null
      phase='ready'
      message='Проверка отменена. Можно отправить запись ещё раз.'
    } else {
      release()
      scene.paint()
    }
    updateRecorder(phase==='ready'?'send':'record')
    return true
  }
  async function requestExternal(){
    if(!external || !onRequestRecording || active || demo) return
    const id=task.taskId
    try { await onRequestRecording(api) }
    catch {
      if(!destroyed && task?.taskId===id && !demo && !active && phase==='idle'){
        message='Не удалось начать запись. Попробуй ещё раз.'
        updateRecorder()
      }
    }
  }
  function click(e){
    if(e.target.closest('.scene')) return scene.click(e)
    const btn=e.target.closest('button')
    if(!btn) return
    if(btn.dataset.task){
      if(openTask(btn.dataset.task)) $('[data-act=back]')?.focus({preventScroll:true})
      return
    }
    switch(btn.dataset.act){
      case 'back': {
        const id=task.taskId
        if(go(null)) $('[data-task="'+id+'"]')?.focus()
        break
      }
      case 'translate':
        translated=!translated
        btn.setAttribute('aria-expanded',translated)
        btn.querySelector('span').textContent=translated?'Скрыть перевод':'Показать перевод'
        $('.guide').innerHTML=instructions()
        if(task.type==='description') scene.paint()
        break
      case 'words':
        words=!words
        $('.guide').innerHTML=instructions()
        $('[data-act=words]').focus({preventScroll:true})
        break
      case 'record': start(); break
      case 'external': requestExternal(); break
      case 'stop': mic?.stop(); break
      case 'send': send(); break
      case 'abort':
      case 'cancel': cancelAttempt(); break
      case 'retry':
        if(demo) options.onLive ? options.onLive() : go(task)
        else { cancelAttempt(); if(external) requestExternal() }
        break
      case 'redo':
        if(confirmLeave()){ cancelAttempt(); start() }
        break
    }
  }
  function destroy(){
    if(destroyed) return
    destroyed=true
    scene?.dispose()
    release()
    if(!options.history)history.clear()
    root.removeEventListener('click',click)
    window.removeEventListener('beforeunload',unload)
    host.remove()
    mounted.delete(element)
  }
  const api={unsafe,openTask,getContext,beginExternalAttempt,showResult,cancelAttempt,destroy}
  if(demoMode){
    api.showExample=raw=>{
      if(!findTask(raw?.taskId)) throw fault('UNKNOWN_TASK')
      const checked=validateResult(raw,{taskId:raw.taskId,attemptId:'demo'},2)
      return go(findTask(checked.taskId),checked)
    }
    api.resume=()=>demo?go(task):false
    api.slot=(name,node)=>{node.slot=name;host.append(node)}
  }
  mounted.set(element,api)
  root.addEventListener('click',click)
  window.addEventListener('beforeunload',unload)
  go(findTask(options.initialTaskId)||null)
  return api
}
window.QazaqTasks ??= Object.freeze({mount,listTasks:()=>tasks.map(({taskId,taskVersion,title,type,promptKk,promptRu})=>
  ({taskId,taskVersion,title,type,promptKk,promptRu}))})
