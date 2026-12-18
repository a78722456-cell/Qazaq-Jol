// Один объект на попытку. При отмене даже поздно выданный поток закрывается.
function capture({ready,failed,started,tick,finishing,onStream,rawCapture}){
  let stream,recorder,start,interval,deadline,closed=false,stopping=false
  let raw,rawResult
  let reason='',durationMs=0
  const parts=[]
  const stopTracks = s=>s?.getTracks().forEach(track=>track.stop())
  function clear(){
    clearInterval(interval)
    clearTimeout(deadline)
    document.removeEventListener('visibilitychange',onVisibility)
  }
  function dispose(){
    closed=true
    raw?.close()
    clear()
    if(recorder && recorder.state!=='inactive'){
      try { recorder.stop() } catch {}
    }
    stopTracks(stream)
  }
  function fail(message){
    if(closed) return
    dispose()
    failed(message)
  }
  function stop(message=''){
    if(stopping || closed || !recorder) return
    stopping=true
    durationMs=Math.min(60000,Math.round(performance.now()-start))
    reason=message
    clear()
    finishing()
    try {
      rawResult=raw?.flush()
      if(recorder.state!=='inactive') recorder.stop()
      stopTracks(stream)
    } catch { fail('Не удалось закончить запись. Попробуй ещё раз.') }
  }
  function onVisibility(){
    if(document.hidden) stop('Запись остановлена, потому что вкладка была скрыта.')
  }
  async function finish(){
    if(closed) return
    if(!stopping){
      durationMs=Math.min(60000,Math.round(performance.now()-start))
      reason='Запись прервана устройством.'
    }
    const direct=await rawResult
    if(closed)return
    if(direct && direct.durationMs>=Math.max(500,durationMs-180)){
      dispose()
      ready(direct,reason)
      return
    }
    const type=parts.find(p=>p.type)?.type || recorder.mimeType || ''
    const blob=new Blob(parts,{type})
    if(!blob.size) return fail(reason+' Запись пустая. Проверь микрофон и попробуй ещё раз.')
    dispose()
    ready({audioBlob:blob,mimeType:blob.type,durationMs},reason)
  }
  async function begin(){
    if(!window.isSecureContext) return fail('Для записи открой страницу через HTTPS или localhost.')
    if(!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder)
      return fail('В этом браузере запись недоступна. Открой страницу в браузере с поддержкой микрофона.')
    try {
      stream=await navigator.mediaDevices.getUserMedia({audio:rawCapture?
        {channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true}:true})
      if(closed) return stopTracks(stream)
      if(document.hidden) return fail('Вкладка была скрыта. Начни запись ещё раз.')
      if(rawCapture){
        raw=await rawCapture(stream)
        if(closed){raw?.close();return stopTracks(stream)}
        if(document.hidden)return fail('Вкладка была скрыта. Начни запись ещё раз.')
      }
      const mimeType=['audio/webm;codecs=opus','audio/ogg;codecs=opus','audio/mp4','audio/webm']
        .find(s=>MediaRecorder.isTypeSupported?.(s))
      try { recorder=new MediaRecorder(stream,mimeType?{mimeType}:{}) }
      catch { recorder=new MediaRecorder(stream) }
      recorder.ondataavailable=e=>{ if(!closed && e.data?.size) parts.push(e.data) }
      recorder.onerror=()=>fail('Не удалось записать звук. Проверь микрофон.')
      recorder.onstop=finish
      raw?.start()
      recorder.start()
      start=performance.now()
      document.addEventListener('visibilitychange',onVisibility)
      const limit=()=>stop('Прошла минута. Запись остановлена.')
      deadline=setTimeout(limit,60000)
      interval=setInterval(()=>{
        const elapsed=performance.now()-start
        if(elapsed>=60000) limit()
        else tick(elapsed)
      },200)
      onStream?.(stream)
      started()
    } catch(error){
      fail(error.name==='NotAllowedError'?
        'Разреши доступ к микрофону в настройках сайта рядом с адресом страницы и нажми «Начать запись» снова.':
        'Микрофон недоступен. Проверь подключение и разрешения браузера.')
    }
  }
  return {begin,stop,dispose}
}
const clock=ms=>ms>=60000?'01:00':'00:'+String(Math.floor(ms/1000)).padStart(2,'0')
