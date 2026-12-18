// У приложения уже есть собственный микрофон. Передайте ему кнопки записи и отмены.
export function installExternal(element, recordAndCheck, options={}) {
  let token
  const trip=window.QazaqJol.mount(element,{
    ...options, recordingMode:'external',onRequestRecording:start,
    onCancelRecording(){token?.abort();token=undefined;options.onCancelRecording?.()},
    onCityChange(event){
      token?.abort()
      token=undefined
      options.onCityChange?.(event)
    }
  })
  async function start(){
    if(token)return false
    const attempt=trip.beginExternalAttempt()
    const pending=token=new AbortController()
    try{
      const result=await recordAndCheck(attempt,pending.signal)
      if(pending!==token)return false
      const ok=trip.showResult(result)
      if(!ok)trip.cancelAttempt()
      return ok
    }catch(err){
      if(pending===token)trip.cancelAttempt()
      if(!pending.signal.aborted)throw err
      return false
    }finally{if(pending===token)token=undefined}
  }
  function cancel(){
    token?.abort()
    token=undefined
    trip.cancelAttempt()
  }
  return {trip,start,cancel,destroy(){cancel();trip.destroy()}}
}
