// One foreground pronunciation, one short UI effect, no speech uploads.
const qjAudio=(()=>{
 const {clips,words,voice}=/*SOUND_PACK*/;
 const key='qazaqJol.effects.v1';
 let enabled=true,active=null,effect=null,last=0;
 try{enabled=localStorage.getItem(key)!=='off'}catch{}
 const lookup=s=>{const word=s.trim().toLowerCase().normalize('NFC');return Object.hasOwn(voice,word)?voice[word]:null};
 const localVoice=()=>window.speechSynthesis?.getVoices().find(v=>v.localService&&/^kk([-_]|$)/i.test(v.lang));
 const available=s=>!!s&&!!(lookup(s)||localVoice());
 function silence(){
  if(effect){effect.pause();effect=null}
 }
 function stop(){
  silence();
  if(active)active.finish('cancel');
 }
 function play(name,force=false){
  if(!enabled||!clips[name]||active||document.hidden)return;
  const now=performance.now();
  if(!force&&now-last<72)return;
  last=now;silence();
  const sound=effect=new Audio(clips[name]);
  sound.volume=name==='select'?.22:.36;
  sound.onended=()=>{if(effect===sound)effect=null};
  sound.play().catch(()=>{});
 }
 function speak(text,slow=false){
  stop();
  return new Promise(resolve=>{
   let player,line;
   const job=active={finish(status){
    if(active!==job)return;
    active=null;clearTimeout(timer);
    if(player){player.onended=player.onerror=null;player.pause()}
    if(line){line.onend=line.onerror=null;if(status!=='done')window.speechSynthesis.cancel()}
    resolve(status);
   }};
   const timer=setTimeout(()=>job.finish('error'),45000);
   function fallback(){
    if(active!==job||line)return;
    const voice=localVoice();
    if(!voice)return job.finish('error');
    line=new SpeechSynthesisUtterance(text);
    line.lang='kk-KZ';line.voice=voice;line.rate=slow?.7:.9;
    line.onend=()=>job.finish('done');
    line.onerror=()=>job.finish('error');
    window.speechSynthesis.speak(line);
   }
   const file=lookup(text);
   if(!file)return fallback();
   player=new Audio('./voice/'+file);
   player.playbackRate=slow?.76:1;
   player.preservesPitch=true;
   player.onended=()=>job.finish('done');
   player.onerror=fallback;
   player.play().catch(fallback);
  });
 }
 function setEnabled(value){
  enabled=value;
  try{localStorage.setItem(key,value?'on':'off')}catch{}
  if(!enabled)silence();
  window.dispatchEvent(new Event('qj-effects'));
 }
 window.addEventListener('storage',e=>{
  if(e.key===key){enabled=e.newValue!=='off';if(!enabled)silence();window.dispatchEvent(new Event('qj-effects'))}
 });
 window.addEventListener('pagehide',stop);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
 return {speak,available,play,stop,words,setEnabled,get enabled(){return enabled},get speaking(){return !!active}};
})();
