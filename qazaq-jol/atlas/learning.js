// В образце можно произнести короткое название того же ориентира.
// Полные названия и сам маршрут остаются из routes.json.
const simpleLandmarks=new Map([
 ['Бәйтерек етегіндегі орталық алаң',['алаң','площадь']],
 ['Аллея бойындағы мүсіндер мен орындықтар',['орындықтар','скамейки']],
 ['«Хан Шатырдың» орталық кіреберісі',['кіреберіс','вход']],
 ['Ақорда алдындағы басты алаң',['алаң','площадь']],
 ['Жол бойындағы «Бәйтерек» монументі',['«Бәйтерек»','«Байтерек»']],
 ['«Ғашықтар» мүсіні',['мүсін','скульптура']],
 ['Жақын маңдағы Нұржол бульвары',['Нұржол бульвары','бульвар Нуржол']],
 ['Түркістан / Мәңгілік Ел көшесі',['Түркістан көшесі','улица Туркестан']],
 ['Алаңдағы субұрқақтар',['субұрқақтар','фонтаны']],
 ['«Медеу» аспалы жол станциясы',['станция','станция']],
 ['Жолдағы ЦУМ',['ЦУМ','ЦУМ']],
 ['Кең орталық баспалдақ',['баспалдақ','лестница']],
 ['Жақын маңдағы Тәуелсіздік саябағы',['Тәуелсіздік саябағы','парк Независимости']],
 ['Әуезов / Желтоқсан көшесі',['Әуезов көшесі','улица Ауэзова']],
 ['Ақмол ауылы / «АЛЖИР» белгісі',['Ақмол ауылы','село Акмол']]
]);
﻿// Каждая точка открывает одну ситуацию для устного ответа.
function speakingTask(k){
 const s=stops[k];
 const route=s.route_to_next;
 const target=route?stops[k+1].name_ru:s.name_ru;
 if(s.practice)return {k,s,target,...s.practice};
 if(!route){
  return {k,s,target,prompt:'Ты закончил прогулку. Назови город, последнее место и скажи, что тебе понравилось.',
   example:'Мен '+names[s.c]+' қаласына келдім. Маған '+s.name_kz+' ұнады.',meaning:'Я приехал в город '+names[s.c]+'. Мне здесь понравилось это место ('+s.name_ru+').',clues:[]};
 }
 const prompts=[
  'Скажи «Иди прямо» и назови, что впереди.',
  'Назови два места по пути. Что прохожий увидит сначала, а что потом?',
  'Что турист увидит сначала, потом и в конце? Назови три места.'
 ];
 const count=Math.min(s.difficulty,route.orientiers_ru.length);
 const clues=route.orientiers_ru.slice(0,count);
 const landmarks=clues.map((label,i)=>{
  const kk=route.orientiers_kz[i];
  return simpleLandmarks.get(kk)||[kk,label];
 });
 const [[one,ruOne], [two,ruTwo]=[], [three,ruThree]=[]]=landmarks;
 let example='Тіке жүр. Алда '+one+' бар.';
 let meaning='Иди прямо. Впереди — '+ruOne+'.';
 if(one==='Артта қалған Мәңгілік алау'){
  return {k,s,target,prompt:'Скажи другу, что нужно идти прямо. Назови то, что осталось позади.',
   example:'Тіке жүр. Мәңгілік алау артта қалды.',meaning:'Иди прямо. Вечный огонь остался позади.',clues};
 }
 if(count>=2){
  example='Алдымен '+one+' көрінеді. Сосын '+two+' көрінеді.';
  meaning='Сначала — '+ruOne+'. Затем — '+ruTwo+'.';
 }
 if(count===3){
  example+=' Соңында '+three+' көрінеді.';
  meaning+=' В конце — '+ruThree+'.';
 }
 return {k,s,target,prompt:prompts[count-1],example,meaning,clues};
}
function openStop(k){
 if(!stops[k]||(!passed(k)&&active!==k)||saving)return;
 showSpeakingTask(speakingTask(k));
}
function showSpeakingTask(task){
 clearMedia();
 stopExample();
 speakLesson(task);
 if(!modal.open)modal.showModal();
 modal.scrollTop=0;
 $('lesson-title').focus({preventScroll:true});
}
