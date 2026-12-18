const localSpeech=document.documentElement.hasAttribute('data-local-asr');
let cancelPreview;

function languageHelp(row,editing=false){
 const hint=row?.language;
 if(!hint)return '';
 const label=hint.source==='example'?'Пример по заданию':hint.source==='model'?'Возможный перевод':'По-казахски можно сказать';
 const changes=hint.changes?.map(([from,to])=>'<div class="wordSwap"><span>'+esc(from)+'</span> → <b lang="kk">'+esc(to)+'</b>'+listenButton(to)+'</div>').join('')||'';
 return '<div class="languageHelp">'+(hint.strength?'<div>'+esc(hint.strength)+'</div>':'')+
  '<b>'+(changes?'Русские корни с казахскими окончаниями':'В расшифровке есть русская речь')+'</b>'+changes+
  (hint.source==='mixed'?'':'<div lang="ru">«'+esc(hint.fragment)+'»</div>'+
  (hint.kazakh?'<small>'+label+'</small><strong lang="kk">'+voicedText(hint.kazakh)+'</strong>'+listenButton(hint.kazakh):''))+
  (hint.sentence?'<small>Твоя фраза с заменами</small><strong lang="kk">'+voicedText(hint.sentence)+'</strong>'+listenButton(hint.sentence):'')+
  (hint.example?'<small>Как объяснить путь от школы</small><strong lang="kk">'+voicedText(hint.example)+'</strong>'+listenButton(hint.example):'')+
  '<small>'+(editing?'Проверь текст. Если распознавание ошиблось, исправь его выше. Иначе попробуй произнести фразу целиком по-казахски.':'Попробуй повторить фразу целиком по-казахски.')+'</small></div>';
}

// Keep the original PCM for playback and storage. For quiet speech apply
// gain in float precision, before rounding can erase the weaker consonants.
function speechSamples(samples){
 const pcm=new Int16Array(samples.length);
 let peak=0,energy=0;
 for(let i=0;i<samples.length;i++){
  const x=Math.max(-1,Math.min(1,samples[i]));
  peak=Math.max(peak,Math.abs(x));energy+=x*x;
  pcm[i]=Math.round(x*32767);
 }
 // Exclude silence and isolated clicks using relative power. A fixed RMS
 // cutoff used to discard entire low-level float recordings.
 if(peak>=.025||peak<.00001||energy<samples.length*peak*peak*.0001)return {pcm};
 const gain=Math.min(1024,.65/peak);
 const recognition=Int16Array.from(samples,x=>Math.round(x*gain*32767));
 return {pcm,recognition};
}

function rawSpeechWorklet(){
 class Voice extends AudioWorkletProcessor{
  constructor(){
   super();
   this.samples=new Float32Array(60*sampleRate);
   this.count=0;
   this.port.onmessage=({data})=>{
    this.live=data==='start';
    if(data==='stop'){
     const out=this.samples.slice(0,this.count);
     this.port.postMessage(out,[out.buffer]);
    }
   };
  }
  process(inputs){
   const chunk=inputs[0][0];
   if(this.live&&chunk&&this.count<this.samples.length){
    const part=chunk.subarray(0,this.samples.length-this.count);
    this.samples.set(part,this.count);this.count+=part.length;
   }
   return true;
  }
 }
 registerProcessor('qj-raw',Voice);
}

function voiceWav(samples){
 const result=speechSamples(samples);
 const size=result.pcm.byteLength;
 const header=new DataView(new ArrayBuffer(44));
 for(const [i,name] of [[0,'RIFF'],[8,'WAVEfmt '],[36,'data']])
  for(let j=0;j<name.length;j++)header.setUint8(i+j,name.charCodeAt(j));
 for(const [i,value] of [[4,size+36],[16,16],[24,16000],[28,32000],[40,size]])header.setUint32(i,value,true);
 for(const [i,value] of [[20,1],[22,1],[32,2],[34,16]])header.setUint16(i,value,true);
 return {...result,audioBlob:new Blob([header.buffer,result.pcm],{type:'audio/wav'}),
  mimeType:'audio/wav',durationMs:Math.round(samples.length/16)};
}

async function openRawSpeech(stream){
 let ctx,node,src,link,timer,resolveFlush;
 const close=()=>{
  clearTimeout(timer);resolveFlush?.(null);
  src?.disconnect();node?.disconnect();
  if(ctx&&ctx.state!=='closed')ctx.close().catch(()=>{});
 };
 try{
  // A capture-only graph needs its own clock even without an output device.
  ctx=new AudioContext({sampleRate:16000,latencyHint:'interactive',sinkId:{type:'none'}});
  if(ctx.sampleRate!==16000||!ctx.audioWorklet)throw Error();
  link=URL.createObjectURL(new Blob(['('+rawSpeechWorklet.toString()+')()'],{type:'text/javascript'}));
  await Promise.race([Promise.all([ctx.audioWorklet.addModule(link),ctx.resume()]),
   new Promise((_,reject)=>{timer=setTimeout(reject,900)})]);
  clearTimeout(timer);
  node=new AudioWorkletNode(ctx,'qj-raw',{channelCount:1,channelCountMode:'explicit'});
  src=ctx.createMediaStreamSource(stream);
  src.connect(node).connect(ctx.destination);
  return {
   start:()=>node.port.postMessage('start'),close,
   flush:()=>new Promise(resolve=>{
    resolveFlush=resolve;
    timer=setTimeout(()=>resolve(null),350);
    node.port.onmessage=({data})=>{clearTimeout(timer);resolve(data.length?voiceWav(data):null)};
    node.port.postMessage('stop');
   })
  };
 }catch{close();return null}
 finally{if(link)URL.revokeObjectURL(link)}
}

async function pcm16(blob){
 if(blob.size>12000000)throw Error('Выбери файл до 12 МБ.');
 const context=new OfflineAudioContext(1,1,16000);
 let sound;
 try{sound=await context.decodeAudioData(await blob.arrayBuffer())}
 catch{throw Error('Не удалось прочитать аудио. Попробуй WAV или MP3.')}
 if(sound.duration<.5||sound.duration>60.5)throw Error('Нужна запись от 0,5 до 60 секунд.');
 const size=Math.min(960000,sound.length);
 const channels=Array.from({length:sound.numberOfChannels},(_,i)=>sound.getChannelData(i));
 if(channels.length===1)return speechSamples(channels[0].subarray(0,size));
 const mono=new Float32Array(size);
 let best=0,loudest=channels[0],mixed=0;
 for(const ch of channels){
  let power=0;
  for(let i=0;i<size;i++){mono[i]+=ch[i]/channels.length;power+=ch[i]*ch[i]}
  if(power>best){best=power;loudest=ch}
 }
 for(const x of mono)mixed+=x*x;
 // Inverted stereo channels can cancel each other on a mono downmix.
 return speechSamples(mixed<best*.18?loudest.subarray(0,size):mono);
}

function previewVoice(booth,lesson){
 const task=lesson.autoTask||(schoolMode?(lesson.id?'speech':'map'):null);
 const field=booth.querySelector('#heard');
 const block=booth.querySelector('#asrPreview');
 const info=booth.querySelector('#asrInfo');
 const tip=booth.querySelector('#autoTip');
 const player=booth.querySelector('audio');
 const clips=document.createElement('div');
 clips.id='asrClips';
 info.after(clips);
 let stopExcerpt;
 function clearExcerpt(){
  if(stopExcerpt){player.pause();stopExcerpt();stopExcerpt=null}
  clips.replaceChildren();
 }
 function showClips(spans){
  if(!spans?.length)return;
  const label=document.createElement('small');
  label.textContent='Проверь на слух. Нажми на слово, чтобы послушать этот момент.';
  clips.append(label);
  for(const span of spans){
   const b=document.createElement('button');
   b.type='button';b.textContent='▶ '+span.word;
   b.onclick=()=>{
    stopExcerpt?.();
    player.pause();
    player.currentTime=Math.max(0,span.start-.28);
    const end=()=>{if(player.currentTime>=span.end+.24)player.pause()};
    const cleanup=()=>{
     player.removeEventListener('timeupdate',end);
     player.removeEventListener('pause',cleanup);
     stopExcerpt=null;
    };
    stopExcerpt=cleanup;
    player.addEventListener('timeupdate',end);
    player.addEventListener('pause',cleanup);
    field.focus({preventScroll:true});
    field.setSelectionRange(span.offset,span.offset+span.word.length);
    player.play().catch(cleanup);
   };
   if(!span.alternative){clips.append(b);continue}
   const pair=document.createElement('div'),swap=document.createElement('button');
   swap.type='button';
   swap.textContent='Заменить на «'+span.alternative+'»';
   swap.onclick=()=>{
    const end=span.offset+span.word.length;
    if(field.readOnly||field.value.slice(span.offset,end)!==span.word)return;
    field.setRangeText(span.alternative,span.offset,end,'select');
    field.dispatchEvent(new Event('input',{bubbles:true}));
    field.focus({preventScroll:true});
   };
   pair.append(b,swap);clips.append(pair);
  }
 }
 const submit=booth.querySelector('#submitVoice');
 let controller,version=0,timer;
 function cancel(){
  clearExcerpt();
  version++;
  clearTimeout(timer);
  controller?.abort();
  submit.disabled=false;
  field.readOnly=false;
 }
 cancelPreview=cancel;
 function refresh(){
  const text=field.value.trim(),id=++version;
  clearTimeout(timer);
  tip.hidden=true;
  if(!task||!text)return;
  timer=setTimeout(async()=>{
   try{
    const feedback=await fetch('/api/feedback',{method:'POST',
     headers:{'X-Soyle':'1','Content-Type':'application/json'},
     body:JSON.stringify({task,text,source:lesson.source||'',prompt:lesson.question||lesson.prompt||'',example:lesson.example||''}),signal:controller.signal});
    if(!feedback.ok)return;
    const row=await feedback.json();
    if(version!==id||!tip.isConnected)return;
    tip.innerHTML='<strong>'+(row.grade?'Предварительно · '+row.grade+' / 10':'Подсказка тренажёра')+'</strong>'+languageHelp(row,true)+'<p>'+esc(row.tip)+'</p>'+
     (row.quote&&!row.language?'<small lang="kk">«'+esc(row.quote)+'»</small>':'')+
     '<small>'+criteriaLabels.map((name,i)=>esc(name)+' '+row.scores[i]+'/2').join(' · ')+'</small>';
    tip.hidden=false;
   }catch{/* Teacher review remains available even when the local service is offline. */}
  },200);
 }
 field.oninput=()=>{clearExcerpt();refresh()};
 return {
  async transcribe(pcm,boosted=false){
   cancel();
   const id=version;
   const request=new AbortController();
   controller=request;
   block.hidden=false;tip.hidden=true;field.readOnly=true;submit.disabled=true;
   field.value='';info.textContent='Распознаём речь на этом компьютере…';
   const timeout=setTimeout(()=>request.abort(),75000);
   try{
    const response=await fetch('/api/transcribe',{method:'POST',body:pcm,
     headers:{'X-Soyle':'1','Content-Type':'application/octet-stream'},signal:request.signal});
    if(!response.ok)throw Error();
    const result=await response.json();
    if(id!==version||!field.isConnected)return;
    field.value=result.text||'';
    showClips(result.uncertain);
    info.textContent=result.note||(boosted?'Тихая запись усилена для распознавания. Проверь слова.':'Сверь текст с записью. Если нужно, исправь слова.');
   }catch{
    if(id===version)info.textContent='Не удалось распознать речь. Проверь запись и впиши услышанные слова.';
   }finally{
    clearTimeout(timeout);
    if(id===version){field.readOnly=false;submit.disabled=false;refresh()}
   }
  }
 };
}
