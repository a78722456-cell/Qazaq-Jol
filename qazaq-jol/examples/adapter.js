// Подключайте из приложения команды. Адрес API передаёт приложение.
export function adaptResult(response) {
  // Если формат сервера отличается, сопоставьте поля только здесь.
  const {cityId, routeId, stopId, taskId, attemptId, transcript, scores, feedback} = response
  return {cityId, routeId, stopId, taskId, attemptId, transcript, scores, feedback}
}

export function createChecker(url) {
  if (!url) throw new Error('Укажите адрес проверки')
  return async function onAttempt({audioBlob, ...metadata}, signal) {
    const form = new FormData()
    const ext = {'audio/ogg':'ogg', 'audio/webm':'webm', 'audio/mp4':'m4a', 'audio/wav':'wav'}
    const format = ext[audioBlob.type.split(';')[0]] || 'bin'
    form.append('audio', audioBlob, 'attempt.' + format)
    form.append('metadata', JSON.stringify(metadata))
    const response = await fetch(url, {method:'POST', body:form, signal})
    if (!response.ok) throw Object.assign(new Error('Ответ сервера ' + response.status), {code:'HTTP_ERROR'})
    return adaptResult(await response.json())
  }
}
