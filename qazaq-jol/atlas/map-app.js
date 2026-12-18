let selected=0,active=null,section='',session,url,timer;
const offsets=keys.map((_,c)=>keys.slice(0,c).reduce((sum,key)=>sum+data[key].length,0));
const progress=keys.map((id,c)=>c===2?0:Math.max(0,Math.min(read()-offsets[c],data[id].length)));
try{
 const saved=JSON.parse(localStorage.getItem(key+'.cities')||'null');
 if(saved)keys.forEach((id,c)=>{if(Number.isInteger(saved[id]))progress[c]=Math.max(0,Math.min(saved[id],data[id].length))});
}catch{}
function passed(k){return stops[k].i<progress[stops[k].c]}
function nextStop(c){return offsets[c]+progress[c]}
function progressCount(){return progress.reduce((a,b)=>a+b,0)}
function saveProgress(){
 try{localStorage.setItem(key+'.cities',JSON.stringify(Object.fromEntries(keys.map((id,c)=>[id,progress[c]]))))}
 catch{notice('Прогресс сохранится до закрытия страницы.')}
}
const modal=document.querySelector('dialog'),field=document.querySelector('.jol');
const coordinates=[[71.430429,51.128201],[76.945645,43.237163],[51.916874,47.106799]];
const catalog=keys.map((cityId,c)=>({cityId,routeId:cityId,names:[names[c],names[c]],coordinates:coordinates[c],illustration:['tower','mountains','bridge'][c],stops:[{coordinates:coordinates[c]}]}));
const journey={city:null,index:0,mode:'country',ready:false,data:{routes:Object.fromEntries(keys.map(k=>[k,{steps:Array(data[k].length).fill(null)}]))}};
const prefsKey='qazaqJol.practice.v1'+suffix;
const prefs={name:readClass()[studentId]||'Путешественник',reduced:false,translate:true};
try{
 const previous=JSON.parse(localStorage.getItem(prefsKey)||'{}');
 for(const key of Object.keys(prefs))if(typeof previous[key]===typeof prefs[key])prefs[key]=previous[key];
}catch{}
function savePrefs(){
 try{localStorage.setItem(prefsKey,JSON.stringify(prefs))}catch{notice('Данные сохранятся только до закрытия страницы.')}
}
const map=new CameraMap(document.querySelector('.terrain'),journey,onMarker,mapControls,()=>prefs.reduced||matchMedia('(prefers-reduced-motion: reduce)').matches,catalog,true);
$('brand').innerHTML=logo+'<span>Qazaq Jol</span>';
$('zoomIn').onclick=()=>map.zoom(1.5);
$('zoomOut').onclick=()=>map.zoom(1/1.5);
$('center').onclick=()=>map.center();
$('frame').onclick=()=>map.frame();
$('countryView').onclick=()=>{expandSheet();showCountry()};
$('countryView').innerHTML=ico('map')+'<span>Весь Казахстан</span>';
$('frame').innerHTML=ico('fit')+'<span>Участок пути</span>';
$('center').innerHTML=ico('focus');
for(const id of ['countryView','frame']){
 const button=$(id);
 button.title=button.textContent;
 button.setAttribute('aria-label',button.textContent);
}
$('sheet').onclick=()=>$('sheet').setAttribute('aria-expanded',String(!field.classList.toggle('small')));
function mapControls(){
 const inPath=map.view==='path';
 const entering=active!==null&&!inPath;
 document.querySelector('.terrain').inert=entering;
 $('zoomIn').disabled=entering;
 $('zoomOut').disabled=entering;
 $('return').hidden=!inPath;
 $('frame').hidden=!inPath;
 field.classList.toggle('walking',map.moving);
 field.classList.toggle('in-city',inPath);
 field.classList.toggle('entering',entering);
 const speak=$('speak');
 if(speak)speak.disabled=map.moving||!inPath;
}
function notice(message){
 clearTimeout(timer);
 $('toast').textContent=message;
 $('toast').hidden=false;
 timer=setTimeout(()=>{$('toast').hidden=true},3400);
}

function showCountry(){
 active=null;section='';journey.city=null;journey.mode='country';
 document.querySelector('.side-content').scrollTop=0;
 draw();map.country();
}
function selectCity(c){

 selected=c;expandSheet();showCountry();
}
function onMarker(id){
 cartoon('map');
 const c=keys.indexOf(id);
 if(c>=0){selectCity(c);return}
 const k=Number(id.slice(5));
 if(!map.moving&&(k===active||passed(k)))openStop(k);
 else notice('Сначала выполни задание на текущей остановке.');
}
function chapter(c,start){
 const original=catalog[c],cityStops=data[keys[c]];
 const wide=[[360,535],[728,300],[1090,545]],phone=[[172,220],[618,685],[172,1160]];
 const chapterStops=cityStops.slice(start,start+3).map((p,i)=>{
  const index=start+i,label=p.name_ru;
  const illustration=/исатай/i.test(label)?'riders':/байтерек/i.test(label)?'tower':/мост/i.test(label)?'bridge':/музей/i.test(label)?'museum':/мечеть/i.test(label)?'mosque':/собор/i.test(label)?'church':/цитадель|городище/i.test(label)?'fortress':/хан шатыр/i.test(label)?'tent':/набережная|река|озер|озёр|фонтан/i.test(label)?'quay':/площад/i.test(label)?'square':/медеу|шымбулак|гора|ущелье/i.test(label)?'mountains':/монумент|памятник/i.test(label)?'monument':'park';
  return {stopId:'stop-'+(offsets[c]+index),coordinates:original.coordinates,names:[esc(label),esc(p.name_kz)],short:esc(label),number:index+1,final:index===cityStops.length-1,art:illustration,scheme:{wide:wide[i],phone:phone[i]}};
 });
 return {...original,stops:chapterStops};
}
function go(k,previous=null){
 if(!stops[k]||k>nextStop(stops[k].c)||map.moving)return;
 if(selected!==stops[k].c){selected=stops[k].c;showCountry()}
 const {c,i}=stops[k],n=data[keys[c]].length;
 const start=Math.max(0,Math.min(n-3,2*Math.floor((i-1)/2)));
 const first=active===null||stops[active].c!==c;
 expandSheet();
 document.querySelector(".side-content").scrollTop=0;
 $("itinerary").open=false;
 active=k;selected=c;journey.mode='walk';
 journey.index=i-start;
 const sectionId=c+':'+start;
 if(section!==sectionId){section=sectionId;journey.city=chapter(c,start)}
 const from=previous!==null&&stops[previous].c===c?stops[previous].i-start:-1;
 const walk=()=>map.walk(from,()=>{draw();mapControls()});
 if(first){draw();mapControls();map.enter(false,walk)}
 else{draw();map.refresh();walk()}
}
function afterStop(k){
 if(progress[selected]===data[keys[selected]].length){
  showCountry();notice(progressCount()===stops.length?'Все три маршрута пройдены!':'Маршрут завершён. Выбери следующий город.');
 }else go(nextStop(selected),k);
}
function draw(){
 map.selectedRoute=keys[selected];
 const total=data[keys[selected]].length;

 const done=nextStop(selected),target=progress[selected]<total?done:offsets[selected];
 for(let c=0;c<keys.length;c++)journey.data.routes[keys[c]].steps=data[keys[c]].map((_,i)=>i<progress[c]?'done':null);
 $('overall').innerHTML=ico('flag')+'<span>Остановки</span><b>'+progressCount()+'/'+stops.length+'</b>';
 $('city').textContent=active===null?'Твой маршрут':names[selected];
 $('sheet').textContent=active===null?'Маршрут · '+names[selected]:names[selected]+' · '+(stops[active].i+1)+'/'+total;
 $('itinerary').hidden=active===null;
 $('cities').hidden=active!==null;
 $('cities').innerHTML=names.map((name,c)=>'<div class="city-row '+(c===selected?'chosen':'')+'"><button data-city="'+c+'" aria-pressed="'+(selected===c)+'"><span class="thumb">'+art(catalog[c].illustration)+'</span><span><strong>'+name+'</strong><small>'+(progress[c]+' / '+data[keys[c]].length+' остановок')+'</small></span>'+ico('right')+'</button></div>').join('');
 $('stops').innerHTML=data[keys[selected]].map((s,i)=>{
  const k=offsets[selected]+i;
  return '<button class="subplace" data-stop="'+k+'" '+(k>done||k===done&&k!==active?'disabled':'')+'><b>'+(k<done?'✓':i+1)+'</b><span>'+esc(s.name_ru)+'</span></button>';
 }).join('');
 if(active===null){
  $('panel').innerHTML='<div class="bubble">'+saiga()+'<div><b>'+(target<done?'Маршрут пройден':progress[selected]?'Дальше — '+esc(stops[target].name_ru):'Путешествуй с Жолдасом')+'</b><p>'+(target<done?'Можешь пройти его ещё раз.': 'Запиши ответ голосом, чтобы открыть следующую точку.')+'</p></div></div><button class="primary" id="start">'+(target<done?'Повторить маршрут':stops[target].i>0?'Продолжить маршрут':'Начать путь · '+names[selected])+' '+ico('arrow')+'</button>';
  $('start').onclick=()=>go(target);
 }else{
  const s=stops[active],r=s.route_to_next;
  $('panel').innerHTML='<div class="current"><small>Остановка '+(s.i+1)+' из '+total+' · '+'Устный ответ'+'</small><h2>'+esc(s.name_ru)+'</h2><p lang="kk" class="kk">'+esc(s.name_kz)+' '+listenButton(s.name_kz)+'</p><p>'+esc(s.description_ru)+'</p>'+(s.practice?'<p class="next-name">'+esc(s.practice.prompt)+'</p>':r?'<p class="next-name">Объясни путь → '+esc(stops[active+1].name_ru)+'</p>':'<p class="next-name">Расскажи, что тебе понравилось</p>')+'</div><button class="primary" id="speak">'+ico('mic')+' '+(active<done?'Ответить ещё раз':'Ответить голосом')+'</button>'+(active<done&&r?'<button class="secondary" id="walkNext">Идти дальше '+ico('arrow')+'</button>':'');
  if(r&&!s.practice){
   $('panel').insertAdjacentHTML('beforeend','<details class="map-help"><summary>Посмотреть маршрут на двух языках</summary><p>'+esc(r.description_ru)+'</p><p lang="kk">'+voicedText(r.description_kz)+'</p>'+voiceTools(r.description_kz,'Послушать маршрут')+'</details>');
  }
  $('speak').onclick=()=>{if(!map.moving&&map.view==='path')openStop(active)};
  if($('walkNext'))$('walkNext').onclick=()=>go(active+1,active);
 }
}
$('cities').onclick=e=>{const b=e.target.closest('[data-city]');if(b&&!b.disabled)selectCity(Number(b.dataset.city))};
$('stops').onclick=e=>{const b=e.target.closest('[data-stop]');if(b&&!b.disabled&&!map.moving)openStop(Number(b.dataset.stop))};
