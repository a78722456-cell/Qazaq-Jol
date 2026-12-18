import {prepareMic} from './runner-mic.mjs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
const base=process.env.TEST_ATLAS
assert.match(base||'',/^http:\/\/127\.0\.0\.1:\d+\/$/,'Run check_school_browser.py to isolate the test database')
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--mute-audio']})
const errors=[]
const shot=async(p,name)=>{
 await p.screenshot({path:'../tmp/atlas-'+p.viewportSize().width+'-'+name+'.png',fullPage:true})
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth && (!document.querySelector('dialog')?.open || document.querySelector('dialog').scrollWidth<=document.querySelector('dialog').clientWidth+1)),name)
}
const submit=async(p,id)=>p.click('#'+id+' [type=submit]')
async function say(s,id,cmd,gain=1){
 const path='../tmp/cmdAigul'+id+'.mp3'
 await s.evaluate(([data,gain])=>sayCommand(data,gain),[existsSync(path)?readFileSync(path).toString('base64'):null,gain])
 if(cmd){
  await s.waitForFunction(cmd=>document.querySelector('#gVoiceState').textContent.includes(cmd+' ·'),cmd,{timeout:3200})
  console.log('Voice',await s.innerText('#gVoiceState'))
 }
}
async function register(p,role,width){
 p.on('pageerror',err=>{errors.push(err.message);console.log(err.message)})
 p.on('response',async r=>{if(r.status()>=400)console.log(r.status(),r.url(),(await r.text().catch(()=>'' )).slice(0,150))})
 p.setDefaultTimeout(7000)
 await p.goto(base)
 await p.waitForSelector('#auth')
 await shot(p,'auth')
 await p.click('[data-role='+role+']')
 await p.fill('#auth [name=name]',role==='teacher'?'Мадина':'Арман')
 await p.fill('#auth [name=login]',role+width)
 await p.fill('#auth [name=password]','test-password')
 await submit(p,'auth')
 await p.waitForSelector(role==='teacher'?'#newClass':'#tryLesson')
}
async function clip(p,name){
 await p.setInputFiles('#voiceFile','../private/'+name+'.wav')
 await p.waitForSelector('#autoTip',{timeout:30000})
 return p.innerText('#autoTip')
}
try{
 for(const width of [1366,390]){
 const page=()=>browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'})
 const s=await page(),t=await page()
 try{
 await s.addInitScript(()=>{
  const play=HTMLMediaElement.prototype.play
  window.played=[]
  HTMLMediaElement.prototype.play=function(){
   const result=play.call(this)
   result.then(()=>window.played.push(this.src.includes('/voice/')?this.playbackRate:
    this.src.startsWith('data:audio/wav')?'effect':'other')).catch(()=>{})
   return result
  }
 })
 await register(s,'student','game'+width)
 await shot(s,'trial')
 await s.reload()
 await s.click('#tryLesson')
 assert.match(await s.innerText('#lesson'),/Мектептен кітапханаға/)
 await shot(s,'lesson')
 await s.locator('.coach .qToken').first().click({timeout:4000})
 await s.waitForFunction(()=>played.includes(1),null,{timeout:4000})
 await s.click('#example summary')
 await s.click('#example [data-slow]',{timeout:4000})
 await s.waitForFunction(()=>played.includes(.76),null,{timeout:4000})
 await s.evaluate(()=>qjAudio.stop())
 await s.click('#example summary')
 if(width===1366){
  await s.route('**/api/transcribe',async route=>{
   const response=await route.fetch()
   const json=await response.json()
   const word=json.text.split(' ')[0]
   json.uncertain=[{word,offset:0,start:.76,end:1.16,alternative:'Балама'}]
   await route.fulfill({response,json})
  },{times:1})
 }
 assert.match(await clip(s,'route-09'),/ориентир/)
 if(width===1366){
  await s.click('#asrClips button')
  await s.waitForFunction(()=>document.querySelector('#booth audio').currentTime>.7)
  await s.waitForFunction(()=>document.querySelector('#booth audio').paused)
  assert.ok(await s.evaluate(()=>document.querySelector('#booth audio').currentTime<2.6))
  assert.ok(await s.evaluate(()=>document.querySelector('#heard').selectionEnd>0))
  const heard=await s.inputValue('#heard')
  await s.getByRole('button',{name:'Заменить на «Балама»'}).click()
  assert.equal(await s.inputValue('#heard'),heard.replace(/^\S+/,'Балама'))
  assert.equal(await s.locator('#asrClips button').count(),0)
  await s.fill('#heard',heard)
 }
 assert.match(await s.inputValue('#heard'),/мектептен/i)
 const original=await s.inputValue('#heard')
 await s.fill('#heard','мен бірінші школға барам содан кейін паркқа барам содан кейін библиотекаға барамын')
 await s.waitForSelector('#autoTip .wordSwap')
 assert.equal(await s.locator('#asrClips button').count(),0)
 assert.equal(await s.locator('#autoTip .wordSwap').count(),3)
 assert.match(await s.innerText('#autoTip'),/7 \/ 10/)
 assert.match(await s.innerText('#autoTip'),/саябаққа/)
 await s.locator('#autoTip').scrollIntoViewIfNeeded()
 await shot(s,'mixed')
 await s.fill('#heard',original)
 await s.waitForSelector('#autoTip:visible')
 assert.equal(await s.locator('#autoTip .wordSwap').count(),0)
 await s.click('#submitVoice')
 await s.click('#toAnswers')
 await s.waitForSelector('[data-attempt]')
 const trial=Number((await s.innerText('.qmark')).split(' ')[0])
 assert.ok(trial>=1&&trial<=10)
 await s.click('[data-tab="1"]')
 await s.click('.qLibrary summary',{timeout:4000})
 await s.fill('.qLibrary input','книга')
 await s.locator('.qMatches .qListen').first().click({timeout:4000})
 assert.match(await s.innerText('.qMatches'),/кітап/)
 await shot(s,'dictionary')
 await s.click('[data-tab="4"]')
 await s.waitForSelector('#wordCard')
 await s.click('[data-effects]:visible',{timeout:4000})
 assert.equal(await s.evaluate(()=>qjAudio.enabled),false)
 await s.evaluate(()=>{window.played=[]})
 await s.click('[data-effects]:visible')
 assert.equal(await s.evaluate(()=>qjAudio.enabled),true)
 await s.waitForFunction(()=>played.includes('effect'),null,{timeout:4000})
 await shot(s,'hub')
 await s.click('#wordCard')
 await s.click('[data-size="5"]')
 await s.waitForSelector('#gTyping')
 await shot(s,'word')
 await s.click('.gIdeas summary')
 await s.locator('[data-fill]').first().click()
 await s.click('[data-key=Enter]')
 await s.waitForSelector('#gBoard [data-state]')
 await s.reload()
 await s.click('[data-tab="4"]')
 await s.click('#wordCard')
 await s.waitForSelector('#gBoard [data-state]')
 assert.equal(await s.locator('#gBoard [data-state]').count(),5)
 await s.click('#gHint')
 await s.waitForSelector('text=Первая буква')
 await shot(s,'words-play')
 await s.click('#gReveal')
 await s.click('#gReveal')
 await s.click('#gSay')
 await s.waitForSelector('#voiceFile',{state:'attached'})
 const target=(await s.innerText('#lesson-title')).split(' · ')[1]
 await clip(s,'route-09')
 await s.fill('#heard','Мен бүгін «'+target+'» сөзін үйрендім. Мне нравится Атырау.')
 await s.waitForSelector('#autoTip .languageHelp')
 assert.match(await s.innerText('#autoTip'),/Маған Атырау ұнайды/)
 await s.click('#submitVoice')
 await s.waitForSelector('.sent .languageHelp')
 await s.click('#toAnswers')
 await s.waitForSelector('[data-attempt]')
 assert.match(await s.locator('.my-work').first().innerText(),/Сөз тап/)
 await s.locator('.my-work summary').first().click()
 assert.match(await s.locator('.my-work .languageHelp').first().innerText(),/Мне нравится Атырау/)
 await s.click('[data-tab="4"]')
 await s.click('#raceCard')
 const frame=await s.waitForSelector('#qazaqRun')
 const f=await frame.contentFrame()
 await f.waitForSelector('.qr .play')
 await f.waitForSelector('.world canvas')
 await f.waitForFunction(()=>document.querySelector('.world canvas').width>300)
 await f.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
 await shot(s,'runner-home')
 await f.click('.citypick')
 await f.locator('.pin').filter({hasText:'Астана'}).click()
 await f.click('.map-foot button')
 await f.waitForSelector('#gMic')
 if(width===390){
  await prepareMic(f)
  await f.click('#gMic')
  await f.waitForSelector('#gVoice.on')
  await say(f,1,'оңға',.015)
  assert.equal(await f.innerText('#gTryResult'),'Правая полоса')
  await shot(s,'mic-check')
  if(existsSync('../tmp/cmdAigul3.mp3')){
   await f.evaluate(data=>sayCommand(data),[0,3].map(i=>readFileSync('../tmp/cmdAigul'+i+'.mp3').toString('base64')))
   await f.waitForFunction(()=>document.querySelector('#gTryResult').innerText.includes('Прыжок'))
   await f.click('#gTrain')
   for(let step=0;step<4;step++){
    await say(f,[0,2,1,3][step])
    await f.waitForFunction(i=>document.querySelector('#gTryResult').innerText.includes(i===3?'Готово':(i+2)+' / 4'),step,{timeout:3200})
   }
   await shot(s,'trained')
   await f.click('#gMoreVoice')
   for(let step=0;step<4;step++){
    await say(f,[4,4,5,5][step])
    await f.waitForFunction(i=>document.querySelector('#gTryResult').innerText.includes(i===3?'Готово':(i+2)+' / 4'),step,{timeout:3500})
   }
   assert.ok(await f.locator('#gMoreVoice').isHidden())
  }
 }
 if(width===390){
  // A deterministic first draw lets a real microphone sample cover the full gate path.
  const spoken=existsSync('../tmp/runner-Aigul-мектеп.mp3')
  if(spoken)await f.evaluate(()=>{window.savedRandom=Math.random;Math.random=()=>.201})
  await f.click('#gGo')
  if(spoken)await f.evaluate(()=>{Math.random=window.savedRandom})
  await f.waitForSelector('.voice-status')
  await say(f,1,'оңға')
  await f.waitForSelector('[data-lane="1"]')
  if(existsSync('../tmp/cmdAigul5.mp3')){
   await say(f,0,'солға')
   await f.waitForSelector('[data-lane="-1"]')
   await say(f,2,'ортаға')
   await f.waitForSelector('[data-lane="0"]')
   await say(f,3,'секір')
   await f.waitForSelector('[data-jumping="true"]',{timeout:2500})
   if(existsSync('../tmp/runner-Aigul-еңкей.mp3')){
    await f.evaluate(data=>sayCommand(data),readFileSync('../tmp/runner-Aigul-еңкей.mp3').toString('base64'))
    // Crouching lasts 420 ms. Sample each animation frame, not a backed-off selector poll.
    await f.waitForFunction(()=>document.querySelector('.qr').dataset.down==='true',null,{polling:'raf',timeout:3500})
   }
   await say(f,5)
   await f.waitForSelector('[data-view="pause"]',{timeout:4000})
   await say(f,4)
   await f.waitForSelector('[data-view="play"]',{timeout:4000})
  }
  await f.waitForSelector('.question')
  await shot(s,'gate')
  await f.locator('.gateEars .hear').first().evaluate(button=>button.click())
  await f.waitForFunction(()=>qjAudio.speaking,null,{timeout:2000})
  await f.waitForFunction(()=>!qjAudio.speaking&&document.querySelector('#gVoiceState').textContent.includes('Слушаю'),null,{timeout:5000})
  assert.equal(await f.locator('.gateEars .hear').count(),3)
  const prompt=await f.innerText('.question strong')
  const words=readFileSync('runner/words.ts','utf8').split(String.fromCharCode(96))[1].split('\n').map(l=>{const [kk,ru]=l.trim().split(' ');return {kk,ru}})
  const answer=words.find(w=>w.ru===prompt).kk
  if(spoken){
   assert.equal(answer,'мектеп')
   await f.evaluate(data=>sayCommand(data),readFileSync('../tmp/runner-Aigul-мектеп.mp3').toString('base64'))
  }else{
   await s.route('**/api/game/command',route=>route.fulfill({json:{command:null,commands:[],heard:answer}}),{times:1})
   await say(f,0)
  }
  await f.waitForSelector('.toast:not(.bad)',{timeout:9500})
  await shot(s,'gate-solved')
 }else{
  await f.getByText('Без микрофона',{exact:true}).click()
  await f.waitForSelector('[data-view="play"]')
  await f.press('.qr','ArrowLeft')
  await f.waitForSelector('[data-lane="-1"]')
  await f.press('.qr','Space')
  await f.waitForSelector('[data-jumping="true"]')
  await f.waitForSelector('.question')
  await shot(s,'gate')
  await f.click('.labels button:nth-child(2)',{force:true})
 }
 await f.click('[aria-label="Пауза"]')
 await f.getByText('Завершить забег').click()
 await f.waitForSelector('[data-view="result"]')
 if(width===390)assert.equal(await f.evaluate(()=>micTest.stream.getAudioTracks()[0].readyState),'ended')
 await shot(s,'finish')
 await s.click('#gBack')
 await s.waitForSelector('#raceCard')
 assert.ok(Number(await s.innerText('.gStats span:last-child b'))>0)
 await s.click('[data-practice="0"]')
 assert.ok((await s.innerText('#lesson-title')).includes(target))
 await s.click('#close')
 assert.deepEqual(errors,[])
 console.log('Games OK',width)
 }catch(e){console.log((await s.innerText('body')).slice(-600));await shot(s,'game-failure');throw e}
 finally{await s.close();await t.close()}
 }
}finally{await browser.close()}
