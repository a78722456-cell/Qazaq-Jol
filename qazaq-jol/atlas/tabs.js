const tabs=['Карта','Разговор','Профиль'];
const icons=['map','mic','user'];
if(schoolMode){tabs.push('Дневник','Игры');icons.push('cards','game')}
const page=$('page'),dock=$('dock');
let tab=0;
dock.innerHTML=tabs.map((label,index)=>'<button data-tab="'+index+'">'+ico(icons[index])+'<span>'+label+'</span></button>').join('');
if(schoolMode){for(const i of [4,3,2])dock.append(dock.querySelector('[data-tab="'+i+'"]'))}
dock.onclick=e=>{
 const button=e.target.closest('[data-tab]');
 if(button)showTab(Number(button.dataset.tab));
};
function expandSheet(){
 field.classList.remove('small');
 $('sheet').setAttribute('aria-expanded','true');
}
function showTab(index){
 stopExample();
 if(tab===4)closeGames();
 tab=index;
 releaseStudentAudio();
 for(const item of dock.children)item.setAttribute('aria-pressed',String(Number(item.dataset.tab)===tab));
 page.hidden=!tab;
 field.classList.toggle('reading',!!tab);
 for(const part of field.querySelectorAll('.field,aside'))part.inert=!!tab;
 page.replaceChildren();
 page.onclick=null;
 if(!tab){map.refresh();return}
 if(tab===1)conversation();
 if(schoolMode&&tab===4)openGames();
 else if(schoolMode&&tab>=2)studentDashboard(tab);
 else if(tab===2)profile();
 page.scrollTop=0;
 page.focus({preventScroll:true});
}
function banner(title,subtitle){
 return '<header class="banner"><div><h1>'+title+'</h1><p>'+subtitle+'</p></div>'+saiga('card')+'</header>';
}
function startRecordingAt(k){
 showTab(0);
 if(map.moving){notice('Идём к следующей остановке…');return}
 if(!passed(k)&&active!==k)go(k);
 openStop(k);
}
// Разговоры идут отдельно от карты. Идентификаторы сохраняются в журнале.
const topics=[
 {id:'hello',title:'Знакомство',hint:'Поздоровайся и представься',color:'#d7f5ed',
  picture:'<path fill="#118c87" d="M7 23Q7 12 19 12H38Q49 12 49 24V31Q49 42 37 42H25L13 51V41Q7 39 7 32Z"/><path d="M18 24H37M18 31H29" stroke="white" stroke-width="4"/><path fill="#ffac50" d="M34 39Q34 29 45 29H49Q59 29 59 39V42Q59 49 54 50V57L45 51Q34 51 34 42Z"/>',
  question:'Сәлем! Сенің атың кім?',ru:'Привет! Как тебя зовут?',
  prompt:'Поздоровайся и назови любое имя. Можешь придумать его.',
  example:'Сәлем! Менің атым Айдана.',meaning:'Привет! Меня зовут Айдана.'},
 {id:'lunch',title:'В столовой',hint:'Попроси что-нибудь на обед',color:'#ffedd1',
  picture:'<path d="M9 32Q13 56 32 56Q52 56 55 32" fill="#e7794b"/><path d="M9 33H55" stroke="#be523b" stroke-width="5"/><path d="M20 24C11 17 24 15 18 9M33 24C23 17 37 14 31 7" stroke="#cb8152" stroke-width="3.5" fill="none"/><path d="M42 33L53 14" stroke="#426c7a" stroke-width="5"/><ellipse cx="54" cy="13" rx="5" ry="8" transform="rotate(30 54 13)" fill="#426c7a"/><path d="M20 41L26 46L32 41L38 46L44 41" stroke="#ffde9b" stroke-width="3" fill="none"/>',
  question:'Не аласың?',ru:'Что возьмёшь?',
  prompt:'Вежливо попроси еду или напиток. В конце поблагодари.',
  example:'Маған сорпа беріңізші. Рақмет!',meaning:'Дайте мне суп, пожалуйста. Спасибо!'},
 {id:'weather',title:'Погода',hint:'Расскажи, как сегодня на улице',color:'#deefff',
  picture:'<circle cx="25" cy="25" r="14" fill="#ffb62f"/><path stroke="#f5a32c" stroke-width="4" d="M25 4V6M4 25H6M10 10L12 12M40 10L38 12M44 25H46M10 40L12 38"/><path fill="#7fa9ea" d="M24 53a10 10 0 0 1 0-20a14 14 0 0 1 27 3a9 9 0 0 1-1 17Z"/><path stroke="#fff" stroke-width="4" d="M26 41H34"/>',
  question:'Бүгін ауа райы қандай?',ru:'Какая сегодня погода?',
  prompt:'Представь, что смотришь в окно. Скажи, тепло или холодно.',
  example:'Бүгін күн жылы.',meaning:'Сегодня тепло.'},
 {id:'bag',title:'Мой рюкзак',hint:'Назови цвет и то, что внутри',color:'#eee7ff',
  picture:'<path d="M25 17V12Q25 4 32 4Q39 4 39 12V17" fill="none" stroke="#6057ac" stroke-width="5"/><rect x="8" y="30" width="48" height="23" rx="7" fill="#6057ac"/><rect x="13" y="12" width="38" height="46" rx="13" fill="#9383e5"/><rect x="19" y="34" width="26" height="18" rx="5" fill="#594da1"/><path stroke="#fce6a3" stroke-width="3" d="M24 39H40"/><path fill="#ffce69" d="M32 16L39 23L32 30L25 23Z"/>',
  question:'Сенің сөмкең қандай?',ru:'Какая у тебя сумка?',
  prompt:'Опиши цвет рюкзака. Потом назови одну вещь внутри.',
  example:'Менің сөмкем көк. Ішінде кітап бар.',meaning:'Моя сумка синяя. В ней есть книга.'},
 {id:'morning',title:'Перед школой',hint:'Опиши своё утро по порядку',color:'#ffe2dd',
  picture:'<path d="M19 50L14 57M45 50L50 57" stroke="#854c52" stroke-width="5"/><path d="M10 22Q3 14 13 8Q20 4 25 11M54 22Q61 14 51 8Q44 4 39 11" fill="#b65254"/><circle cx="32" cy="34" r="23" fill="#ed7765"/><circle cx="32" cy="34" r="17" fill="#fff8e7"/><path d="M32 23V34L40 38" fill="none" stroke="#744454" stroke-width="4"/>',
  question:'Таңертең не істейсің?',ru:'Что ты делаешь утром?',
  prompt:'Назови два дела. Скажи, что делаешь сначала, а что потом.',
  example:'Алдымен жуынамын. Сосын таңғы ас ішемін.',meaning:'Сначала я умываюсь. Потом завтракаю.'},
 {id:'park',title:'После школы',hint:'Пригласи друга на прогулку',color:'#e1f4d5',
  picture:'<path fill="#88c266" d="M5 42Q9 24 16 24Q22 6 31 8Q43 8 45 25Q59 25 59 42Z"/><path d="M32 28V56M32 42L43 32M32 37L23 30" fill="none" stroke="#88603a" stroke-width="5"/><path d="M10 56H54" stroke="#529669" stroke-width="5"/>',
  question:'Сабақтан кейін қайда барамыз?',ru:'Куда пойдём после уроков?',
  prompt:'Предложи пойти в парк. Скажи, чем вы там займётесь.',
  example:'Саябаққа барайық. Онда доп ойнайық.',meaning:'Пойдём в парк. Давай поиграем там в мяч.'}
];
if(localSpeech)topics.push(
 {id:'library',autoTask:'route',title:'В библиотеку',hint:'Объясни путь через парк',color:'#d9f4e6',
  picture:'<path d="M12 45V18H49V39" fill="none" stroke="#15866b" stroke-width="5" stroke-dasharray="6 6"/><circle cx="12" cy="46" r="8" fill="#15866b"/><path fill="#ed9940" d="M49 56Q27 31 49 27Q71 31 49 56"/><circle cx="49" cy="37" r="4" fill="white"/>',
  question:'Мектептен кітапханаға қалай баруға болатынын түсіндір.',ru:'Объясни путь от школы до библиотеки.',
  prompt:'Мектеп → Саябақ → Кітапхана. У парка поверни направо.',
  example:'Алдымен мектептен шық. Содан кейін саябаққа дейін түзу жүр де, оңға бұрыл. Соңында кітапханаға жетесің.',
  meaning:'Выйди из школы, иди прямо до парка и поверни направо. Так дойдёшь до библиотеки.'},
 {id:'atyrau',autoTask:'opinion',title:'Атырау',hint:'Поделись мнением о городе',color:'#def1ff',
  picture:'<circle cx="45" cy="16" r="9" fill="#ffb13e"/><path fill="#488fbd" d="M8 21h13v20H8zM25 10h11v31H25zM40 27h15v14H40z"/><path d="M7 49q7-6 13 0t13 0 13 0 12 0" fill="none" stroke="#318dba" stroke-width="5"/>',
  question:'Атырау туралы пікіріңді айт. Неге олай ойлайсың?',ru:'Что ты думаешь об Атырау?',
  prompt:'Выскажи мнение и объясни почему.',example:'Маған Атырау ұнайды, өйткені мұнда Жайық өзені бар.',
  meaning:'Мне нравится Атырау, потому что здесь есть река Урал.'},
 {id:'holiday',autoTask:'greeting',title:'Поздравление',hint:'Поздравь друга с праздником',color:'#fff1d9',
  picture:'<path d="M10 54V10" stroke="#675b40" stroke-width="4"/><path d="M12 10Q24 4 36 10T56 10V38Q46 44 35 38T12 38Z" fill="#12a9bf"/><circle cx="34" cy="24" r="8" fill="#ffdc48"/>',
  question:'Досыңды Тәуелсіздік күнімен құттықта.',ru:'Поздравь друга с Днём независимости.',
  prompt:'Назови праздник и добавь пожелание.',example:'Тәуелсіздік күні құтты болсын! Саған сәттілік тілеймін.',
  meaning:'С Днём независимости! Желаю тебе удачи.'}
);
function conversation(){
 const cards=topics.map((item,i)=>
  '<button class="topic" data-talk="'+item.id+'" style="--delay:'+i*45+'ms">'+
  '<svg viewBox="0 0 64 64" stroke-linecap="round" aria-hidden="true" style="background:'+item.color+'">'+item.picture+'</svg>'+
  '<span><strong>'+item.title+'</strong><small>'+item.hint+'</small></span>'+ico('right')+'</button>');
 page.innerHTML='<div class="content talks">'+banner('Разговор','Выбери тему и ответь голосом. В диалогах есть примеры с переводом.')+
  wordLibrary()+
  (schoolMode?'<button class="read-story" id="retellPractice">'+ico('cards')+'<span><strong>Пересказ · Жайық</strong><small>Прочитай и расскажи своими словами</small></span>'+ico('right')+'</button>':'')+
  (localSpeech?'<h2>Задания из кейса</h2><div class="topics">'+cards.slice(6).join('')+'</div>':'')+
  '<h2>Начни с короткого ответа</h2><div class="topics">'+cards.slice(0,3).join('')+'</div>'+
  '<h2>Попробуй две фразы</h2><div class="topics">'+cards.slice(3,6).join('')+'</div>'+
  '<p class="talk-note">Это отдельная практика. Твой маршрут на карте останется на месте.</p></div>';
 bindLibrary();
 if(schoolMode)$('retellPractice').onclick=()=>openRetell();
 page.onclick=e=>{
  const button=e.target.closest('[data-talk]');
  if(button)openTopic(button.dataset.talk);
 };
}
function openTopic(id){
 const topic=topics.find(item=>item.id===id);
 if(!topic||saving)return;
 if(tab!==1)showTab(1);
 showSpeakingTask({...topic,k:null,clues:[]});
}
function talkSaved(){
 $('lesson').innerHTML='<div class="sent">'+saiga('card')+'<h2 id="lesson-title" tabindex="-1">Ответ на проверке</h2>'+
  '<p>Запись уже в профиле. Там же появится совет учителя.</p>'+
  '<button class="primary" id="moreTalk">Выбрать другую тему</button><button id="toAnswers">Мои ответы</button></div>';
 modal.scrollTop=0;
 $('lesson-title').focus({preventScroll:true});
 $('moreTalk').onclick=()=>modal.close();
 $('toAnswers').onclick=()=>{modal.close();showTab(2)};
}
function profile(){
 page.innerHTML='<div class="content">'+'<header class="banner personal"><div><h1>Профиль</h1><p>'+esc(prefs.name)+'</p></div>'+
  '<button id="mascot" aria-label="Сайгак">'+saiga('card')+'</button></header><h2>Мои ответы</h2>'+
  soundToggle()+'<section id="myAnswers">Загружаем записи…</section>'+rosterPanel()+
  (localSpeech?'<a class="jury-link" href="./jury.html">Разборы для жюри →</a>':'')+
  '<details class="preferences"><summary>Настройки</summary><section class="settings">'+
  '<label>Имя<input id="nickname" maxlength="24" value="'+esc(prefs.name)+'"></label>'+
  '<label>Сразу показывать пример<input type="checkbox" id="translate"></label>'+
  '<label>Уменьшить движение<input type="checkbox" id="reduced"></label></section></details></div>';
 let presses=0,firstTap=0;
 $('mascot').onclick=()=>{
  const now=performance.now();
  if(!presses||now-firstTap>3500){presses=0;firstTap=now}
  if(++presses===5){
   presses=0;
   teacherUnlocked=true;
   if(location.hash==='#teacher')teacherRoute();
   else location.hash='#teacher';
  }
 };
 wireRoster();
 showMyAnswers();
 $('nickname').onchange=e=>{
  prefs.name=e.target.value.trim()||'Путешественник';
  e.target.value=prefs.name;
  page.querySelector('.banner p').textContent=prefs.name;
  savePrefs();
  const current=page.querySelector('[data-student]:disabled');
  if(current)current.textContent=prefs.name+' · сейчас';
  try{saveClass({...readClass(),[studentId]:prefs.name})}catch{}
 };
 for(const id of ['translate','reduced']){
  $(id).checked=prefs[id];
  $(id).onchange=e=>{prefs[id]=e.target.checked;savePrefs();motionSetting()};
 }
}
showTab(0);
