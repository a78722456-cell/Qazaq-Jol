// 16 kHz mono. Only bounded speech bursts leave the browser, for the loopback server.
function raceDetector(){
 class CommandDetector extends AudioWorkletProcessor{
  constructor(){
   super();
   this.floor=.00045;
   this.level=0;this.framesUntilMeter=0;
   this.ambient=[];
   this.reset();
   this.port.onmessage=({data})=>{this.active=data;this.reset()};
  }
  reset(){
   this.frames=[];this.hot=this.quiet=this.count=0;
   this.peak=0;this.attempts=0;this.preview=false;
  }
  pcm(pad=0){
   const samples=new Int16Array((this.frames.length+pad)*this.frames[0].length);
   let i=0;
   for(const frame of this.frames)for(const x of frame)samples[i++]=Math.round(32767*Math.max(-1,Math.min(1,x)));
   return samples;
  }
  process(inputs){
   const chunk=inputs[0][0];
   if(!chunk||!this.active)return true;
   let power=0;
   for(const x of chunk)power+=x*x;
   const rms=Math.sqrt(power/chunk.length);
   // A fan or a busy room can be louder than a quiet voice. Estimate a
   // stationary floor once, without discarding the first voiced frames.
   if(this.ambient.length<16){
    this.ambient.push(rms);
    if(this.ambient.length===16){
     const low=Math.min(...this.ambient),high=Math.max(...this.ambient);
     if(high<low*2.3)this.floor=Math.min(.035,low*1.15);
    }
   }
   this.level=Math.max(this.level,rms);
   if(--this.framesUntilMeter<=0){
    this.port.postMessage({level:this.level,turn:this.active});
    this.level=0;this.framesUntilMeter=10;
   }
   // Hysteresis preserves weak consonants and the start of quiet words.
   const loud=rms>Math.max(.00065,this.floor*(this.count?1.9:3));
   this.frames.push(chunk.slice());
   if(!this.count){
    if(this.frames.length>24)this.frames.shift();
    if(!loud)this.floor=.96*this.floor+.04*Math.min(.02,rms);
    this.hot=loud?this.hot+1:0;
    if(this.hot<3)return true;
    this.port.postMessage({talking:true,turn:this.active});
   }
   this.count++;
   this.peak=Math.max(this.peak,rms);
   this.quiet=loud?0:this.quiet+1;
   // Start inference after 40 ms, but never act before the original 120 ms
   // boundary. Keep every frame so a breath or a second syllable can resume.
   const silent=!loud&&rms<=Math.min(.00065,this.peak*.015);
   if(this.preview&&!silent){
    this.preview=false;
    this.port.postMessage({cancel:true,turn:this.active});
   }
   if(this.quiet===5&&this.attempts<2&&this.count>=20&&this.count<200&&silent){
    this.attempts++;this.preview=true;
    const samples=this.pcm(10);
    this.port.postMessage({preview:true,samples,turn:this.active},[samples.buffer]);
   }
   // 128 samples per render quantum. End after 120 ms of quiet.
   if(this.quiet>=15||this.count>=210){
    const valid=this.count-this.quiet>=7;
    if(this.count>=210){
     const levels=this.frames.map(f=>Math.sqrt(f.reduce((p,v)=>p+v*v,0)/f.length)).sort((a,b)=>a-b);
     this.floor=Math.max(.0002,Math.min(.035,levels[Math.floor(levels.length*.2)]));
    }
    const samples=valid?this.pcm():new Int16Array(0);
    const identical=this.preview&&samples.subarray(-10*chunk.length).every(x=>x===0);
    this.port.postMessage({samples,turn:this.active,identical,end:currentTime-this.quiet*chunk.length/sampleRate},[samples.buffer]);
    this.reset();
   }
   return true;
  }
 }
 registerProcessor('race-command',CommandDetector);
}

// One race only. Compare 24 normalized spectral frames, allowing small
// timing differences. An ambiguous match must not steer or submit an answer.
function raceProfile(){
 const moves=['солға','ортаға','оңға','секір'],samples=new Map();
 const controls=['алға','алға','тоқта','тоқта'],extra=[];
 function distance(x,y){
  // Align time locally, allowing at most four frames of displacement.
  let prev=new Float64Array(25).fill(Infinity),next=new Float64Array(25);
  prev[0]=0;
  for(let i=1;i<=24;i++){
   next.fill(Infinity);
   for(let j=Math.max(1,i-4);j<=Math.min(24,i+4);j++){
    let cost=0;
    for(let k=0;k<13;k++)cost+=(x[13*(i-1)+k]-y[13*(j-1)+k])**2;
    cost=cost/1152;
    next[j]=Math.min(prev[j-1]+cost,prev[j]+.5*cost+.03,next[j-1]+.5*cost+.03);
   }
   [next,prev]=[prev,next];
  }
  return prev[24]/24;
 }
 function localDistance(x,y){
  const row=Array(24).fill(Infinity),col=row.slice();
  for(let i=0;i<24;i++)for(let j=Math.max(0,i-4);j<=Math.min(23,i+4);j++){
   let cost=0;
   for(let k=0;k<13;k++)cost+=(x[13*i+k]-y[13*j+k])**2;
   cost=cost/1152+.04*(i-j)**2;
   row[i]=Math.min(row[i],cost);col[j]=Math.min(col[j],cost);
  }
  return row.concat(col).reduce((s,v)=>s+v,0)/48;
 }
 return {
  moves,controls,clear(){samples.clear();extra.length=0},get size(){return samples.size},
  resetControls(){extra.length=0},get controlCount(){return extra.length},
  learnControl(command,shape){
   if(command!==controls[extra.length]||shape?.length!==312)return false;
   if(extra.length%2&&distance(shape,extra.at(-1))>.24)return false;
   if([...samples.values(),...(extra.length>=2?extra.slice(0,2):[])].some(v=>distance(shape,v)<.07))return false;
   extra.push(shape);return true;
  },
  remember(command,shape){
   if(!moves.includes(command)||shape?.length!==312)return false;
   if([...samples].some(([other,v])=>other!==command&&distance(shape,v)<.07))return false;
   samples.set(command,shape);return true;
  },
  match(shape,heard='',recognized=null,inferred=false){
   if(shape?.length!==312||samples.size!==moves.length)return recognized;
   const scores=[...samples].map(([cmd,v])=>[cmd,distance(v,shape)]);
   if(extra.length===4){
    for(const i of [0,2])scores.push([controls[i],Math.min(localDistance(extra[i],shape),localDistance(extra[i+1],shape))]);
   }
   const [a,b]=scores.sort((u,v)=>u[1]-v[1]);
   if(recognized){
    if(inferred&&(a[0]!==recognized||a[1]>.155&&b[1]-a[1]<.06))return null;
    // A clipped or ambiguous homophone should not override the player's
    // calibration. Never change one recognized action to a different one.
    if(recognized==='алға'&&extra.length===4&&/^ал[ғгх]а+$/iu.test(heard)
       &&(a[0]!==recognized||b[1]-a[1]<.01))return null;
    if(recognized==='тоқта'&&extra.length===4&&scores.find(v=>v[0]===recognized)[1]>.27&&/^то[кқ]та$/iu.test(heard))return null;
    if(recognized==='ортаға'&&heard==='орта'&&(a[0]!==recognized||a[1]>.15))return null;
    return recognized;
   }
   // An answer also requires an isolated acoustic candidate for the
   // calibrated command. No menu actions on arbitrary short sounds.
   // «алда» is a separate word. Never use it to submit an answer.
   if(a[0]==='алға')return a[1]<.115&&b[1]-a[1]>.04&&/^(?:[ао]л ?[тғгх]|бал[ғг])а$/iu.test(heard)?a[0]:null;
   if(a[0]==='тоқта'){
    const plausible=/^[жтдл]?[оұу][қкг] ?[тд]а[пкт]?$/iu.test(heard);
    return plausible&&a[1]<.20&&b[1]-a[1]>.01?a[0]:null;
   }
   // The three-syllable command can vary more in tempo than the short ones.
   const limit=a[0]==='ортаға'&&b[1]-a[1]>.09 ? .175 : .14;
   const margin=a[1]<.11 ? .035 : .05;
   return a[1]<limit&&b[1]-a[1]>margin?a[0]:null;
  }
 };
}

function raceMicrophone(signal,ui,profile){
 const headers={'Content-Type':'application/octet-stream','X-Soyle':'1'};
 // Load both models while the menu is visible. This request has no audio,
 // and only the explicit microphone button can start capture.
 function warmup(){
  return fetch('/api/game/command',{method:'POST',headers,body:new Uint8Array(0),signal})
   .then(r=>r.ok).catch(()=>false);
 }
 let readyModel=warmup();
 let ctx,stream,node,pending,preview,cancelStart,epoch=0,turn=0,talking=false,queue=[];
 const say=ui.status;
 const gateNow=()=>ui.atGate()?ui.gate():null;
 async function recognize(samples,gate,request,early=false){
  const mode=gate?'gate':early?'preview':'track';
  const res=await fetch('/api/game/command',{method:'POST',headers:{...headers,'X-Runner':mode},body:samples,signal:request.signal});
  if(!res.ok)throw Error();
  return res.json();
 }
 function cancelPreview(){
  preview?.request.abort();preview=null;
 }
 function reset(active){
  turn++;talking=false;queue=[];ui.level(0);
  cancelPreview();
  pending?.abort();pending=null;
  node?.port.postMessage(active?turn:0);
  if(node)say(active?'Слушаю…':'');
 }
 function stop(message='Микрофон выключен'){
  cancelStart?.();
  epoch++;reset(false);
  stream?.getTracks().forEach(track=>track.stop());
  node?.disconnect();ctx?.close().catch(()=>{});
  node=ctx=stream=null;
  ui.state('off');say(message);
 }
 function handle(data){
  if(!node||data.turn!==turn)return;
  if(data.cancel){cancelPreview();return}
  if(data.preview){
   if(pending||preview||ui.calibrating()||ui.atGate())return;
   const request=new AbortController(),gate=gateNow();
   preview={request,gate,result:recognize(data.samples,gate,request,true).catch(()=>null)};
   return;
  }
  if(data.level!==undefined){
   ui.level(Math.min(1,Math.sqrt(data.level*12)));
   return;
  }
  talking=!!data.talking;
  if(talking){say('Слышу голос…');return}
  if(preview&&(preview.gate!==gateNow()||pending||data.samples.length<3200))cancelPreview();
  if(data.samples.length<3200){if(!pending)say('Скажи чуть громче');return}
  const end=performance.now()-1000*Math.max(0,ctx.currentTime-data.end);
  queue.push({samples:data.samples,end,preview,identical:data.identical});
  preview=null;
  if(queue.length>3)queue.shift();
  pump();
 }
 async function pump(){
  if(pending||!node||!queue.length)return;
  const {samples,end,preview:early,identical}=queue.shift();
  if(performance.now()-end>950){early?.request.abort();say('Повтори команду');return pump()}
  const request=pending=early?.request||new AbortController();
  const timeout=setTimeout(()=>request.abort(),ui.atGate()?3500:1200);
  try{
   const gate=gateNow();
   let row=early?await early.result:null;
   if(request!==pending)return;
   // For nonzero background, require a verified command and agreement
   // with any calibration. Otherwise use the original, complete recording.
   if(!row||(!identical&&(!row.verifiedCommand||
       profile&&!profile.match(row.shape,row.heard,row.command,row.inferred)))){
    row=await recognize(samples,gate,request);
   }
   const {command,commands,heard,shape,inferred,gateWord,suggestion}=row;
   if(request!==pending||gate&&(!ui.atGate()||gate!==ui.gate()))return;
   if(ui.training(command,commands,heard,shape)){say('Проверка голоса');return}
   const choice=profile&&!(commands?.length>1)?profile.match(shape,heard,command,inferred):command;
   if(gate&&(!command||inferred)){
    let text=gateWord||heard;
    if(!ui.answer(gate,text)){
     // A full Kazakh pass is reserved for a word at the current gate.
     // Never send a list of options or the expected answer to the model.
     const body=samples.length<8000?new Int16Array(8000):samples;
     if(body!==samples)body.set(samples);
     const response=await fetch('/api/transcribe',{method:'POST',headers,body,signal:request.signal});
     if(request!==pending)return;
     if(!response.ok)throw Error();
     text=(await response.json()).text;
     if(request!==pending||gate!==ui.gate())return;
     if(!ui.answer(gate,text)){
      if(suggestion&&ui.suggest(gate,suggestion))say('«'+suggestion+'»? Скажи «алға» или повтори слово');
      else say('Повтори слово или выбери дорожку');
      return;
     }
    }
    say('Услышал «'+text+'»');return;
   }
   if(!choice){say(heard?'Слышу «'+heard+'». Повтори':'Не разобрал. Повтори чуть громче');return}
   const delay=Math.round(performance.now()-end);
   const list=commands?.length?commands:[choice];
   say(list.join(' + ')+' · '+delay+' мс');
   for(const item of list)ui.execute(item,delay);
  }catch{if(request===pending)say('Не расслышал. Повтори команду')}
  finally{clearTimeout(timeout);if(pending===request){pending=null;pump()}}
 }
 function start(){
  if(ctx)return Promise.resolve();
  const cancelled=new Promise(resolve=>{cancelStart=resolve});
  return Promise.race([connect(),cancelled]);
 }
 async function connect(){
  const id=++epoch;
  ui.state('connecting');say('Подключаю микрофон…');
  try{
   const audio=ctx=new AudioContext({sampleRate:16000,latencyHint:'interactive',sinkId:{type:'none'}});
   if(!audio.audioWorklet||audio.sampleRate!==16000)throw Error();
   const url=URL.createObjectURL(new Blob(['('+raceDetector.toString()+')()'],{type:'text/javascript'}));
   const warm=readyModel.then(ok=>ok||signal.aborted?ok:(readyModel=warmup()));
   const setup=Promise.all([audio.resume(),audio.audioWorklet.addModule(url),warm])
    .then(([, ,ok])=>ok).catch(()=>false).finally(()=>URL.revokeObjectURL(url));
   const mic=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
   if(id!==epoch){mic.getTracks().forEach(t=>t.stop());return}
   stream=mic;
   mic.getAudioTracks()[0].onended=()=>{if(id===epoch)stop('Микрофон отключён')};
   const ready=await setup;
   if(id!==epoch)return;
   if(!ready)throw Error();
   node=new AudioWorkletNode(audio,'race-command');
   node.port.onmessage=event=>handle(event.data);
   audio.createMediaStreamSource(mic).connect(node).connect(audio.destination);
   reset(true);ui.state('on');
  }catch(error){
   if(id===epoch)stop(error.name==='NotAllowedError'?'Разреши доступ к микрофону или используй кнопки':'Голос недоступен · используй кнопки');
  }
 }
 window.addEventListener("runner-close",()=>stop(),{signal});
 signal.addEventListener('abort',()=>stop(),{once:true});
 window.addEventListener('pagehide',()=>stop(),{signal});
 return {start,stop,reset,get busy(){return talking||!!pending},get enabled(){return !!node}};
}
