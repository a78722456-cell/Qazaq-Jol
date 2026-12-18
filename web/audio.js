export async function record(onTick, onFinish, onError) {
  if (!navigator.mediaDevices || !window.MediaRecorder)
    throw Error("Открой страницу на localhost в браузере с поддержкой записи.")
  const mic = await navigator.mediaDevices.getUserMedia({audio:true})
  const release = () => mic.getTracks().forEach(track => track.stop())
  try {
    const recorder = new MediaRecorder(mic)
    const chunks = []
    const start = performance.now()
    const stop = () => { if (recorder.state !== 'inactive') recorder.stop() }
    recorder.ondataavailable = e => chunks.push(e.data)
    recorder.onstop = async () => {
      clearInterval(tick)
      clearTimeout(limit)
      release()
      try {
        const blob = new Blob(chunks, {type: recorder.mimeType})
        await onFinish(await decode(blob), blob)
      } catch(e) { onError(e) }
    }
    recorder.start()
    const tick = setInterval(() => onTick(Math.floor((performance.now()-start)/1000)), 200)
    const limit = setTimeout(stop, 60000)
    return stop
  } catch(e) { release(); throw e }
}

// Convert in the browser. The API only accepts mono 16 kHz PCM16LE.
export async function decode(blob) {
  if (blob.size > 12000000) throw Error("Выбери аудиофайл до 12 МБ.")
  const context = new OfflineAudioContext(1, 1, 16000)
  const buffer = await context.decodeAudioData(await blob.arrayBuffer())
  if (buffer.duration > 60.5 || buffer.duration < 0.5)
    throw Error("Ответ должен длиться от 0,5 до 60 секунд.")
  const samples = new Int16Array(Math.min(buffer.length, 960000))
  const channels = Array.from({length:buffer.numberOfChannels}, (_,i) => buffer.getChannelData(i))
  for (let i=0; i<samples.length; i++) {
    let sum = 0
    for (const channel of channels) sum += channel[i]
    samples[i] = Math.round(32767 * Math.max(-1, Math.min(1, sum/channels.length)))
  }
  return samples
}
