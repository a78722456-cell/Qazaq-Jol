import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {createServer} from 'vite'
const server=await createServer({server:{port:5198,host:'127.0.0.1'}})
await server.listen()
const dev=server.resolvedUrls.local[0], base=process.env.STATIC_URL||dev+'dist/'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--disable-gpu','--autoplay-policy=no-user-gesture-required']})
const errors=[],output=process.env.SHOTS||'tests/screenshots'
mkdirSync(output,{recursive:true})
let p
const sel=s=>p.locator(s)
const act=id=>sel('[data-a="'+id+'"]:visible').first().click()
const click=s=>sel(s).first().click()
const key=(s,k='Enter')=>sel(s).first().press(k)
const shot=name=>p.screenshot({path:output+'/'+name+'.png'})
const visible=async s=>assert.ok(await sel(s).first().isVisible(),s)
const ctx=()=>p.evaluate(()=>window.trip.getContext())
const wait=s=>sel(s).first().waitFor({state:'visible'})
const seen=async(s,t)=>assert.ok((await sel(s).first().textContent()).includes(t),s+' '+t)
const open=async(width,height,opts={})=>{
 if(p)await p.close({runBeforeUnload:false})
 p=await browser.newPage({viewport:{width,height},reducedMotion:'reduce',hasTouch:true,...opts})
 p.setDefaultTimeout(6500)
 p.on('pageerror',e=>errors.push(e.message))
 // Offline test blocks third-party scripts, including those injected by desktop software.
 p.on('console',m=>{
  if(m.type()!=='error')return
  if(m.text()==='Failed to load resource: net::ERR_FAILED' &&
     /^https?:\/\/gc\.kis\.v2\.scr\.kaspersky-labs\.com\//.test(m.location().url)){
   console.warn('External desktop script blocked by offline test')
   return
  }
  errors.push(m.text())
 })
 p.on('response',r=>{if(r.status()>=400)errors.push(r.url()+' '+r.status())})
 await p.route('**/*',route=>{
  const u=new URL(route.request().url())
  return (u.protocol==='blob:' || ['127.0.0.1','localhost'].includes(u.hostname))?route.continue():route.abort()
 })
 await p.addInitScript(()=>{
  window.permissionRequests=0
  Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:async()=>{
   window.permissionRequests++
   throw new DOMException('Отказ','NotAllowedError')
  }}})
 })
 await p.goto(base+'classic.html')
 await wait('[data-marker=atyrau]')
}
const sizes=[[360,800],[390,844],[412,915],[768,1024],[1366,768],[1440,900]]
async function fit(){
 const widths=await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth])
 assert.ok(widths[0]<=widths[1],widths)
 const rects=await sel('.pins button:visible').evaluateAll(els=>els.map(e=>e.getBoundingClientRect().toJSON()))
 assert.ok(rects.every(r=>r.width>=44&&r.height>=44&&r.left>=0&&r.right<=widths[1]+1),JSON.stringify(rects))
}
async function mount(opts='{}'){
 await p.evaluate(({opts})=>{
  window.trip?.destroy()
  const container=document.createElement('div')
  container.style.height='100dvh'
  document.querySelector('#journey')?.remove()
  document.body.appendChild(container)
  window.container=container
  window.trip=window.QazaqJol.mount(container,new Function('return ('+opts+')')())
 },{opts})
}
async function goSpeech(){
 await act('start')
 await act('skip')
 await act('skip')
 await wait('.speech .prompt')
}
try {
 for(const [w,h] of (process.env.QUICK?[]:sizes)){
  await open(w,h)
  await fit();await shot('map-'+w)
  assert.equal(await sel('.city-pin').count(),3)
  assert.equal(await p.evaluate(()=>permissionRequests),0)
  await seen('.overall','0/9')
  await click('[data-marker=astana]')
  await wait('.here')
  await shot('path-'+w)
  await act('start')
  await click('[data-choose="1"]')
  await seen('.explain','Саябақ')
  await act('advance')
  await click('[data-choose="0"]');await click('[data-choose="1"]')
  await click('[data-choose="1"]');await click('[data-choose="2"]')
  await act('advance')
  await visible('[data-act=record]')
  await shot('lesson-'+w)
  await act('closeLesson');await act('geo');await shot('geo-'+w)
  await act('country');await seen('.overall','2/9')
  console.log('Размер',w,h,'✓')
 }
 await open(1366,768)
 await mount(`{recordingMode:'external',profileKey:'integration',onCityChange:e=>(window.changes??=[]).push(e),onRouteRedirect:e=>(window.redirects??=[]).push(e),onRouteComplete:e=>(window.finished??=[]).push(e)}`)
 await key('[data-marker=atyrau]')
 assert.equal((await ctx()).stopId,'atyrau-01')
 await act('country')
 await act('expand:astana')
 await act('pick:astana-03')
 await seen('.toast','точку 3')
 assert.equal((await ctx()).stopId,'astana-01')
 await act('start')
 await act('all')
 await click('[data-marker=astana-03]')
 assert.equal((await ctx()).stopId,'astana-01')
 await key('[data-choose="1"]','Space')
 await click('[data-marker=astana-02] .placard')
 assert.equal((await ctx()).stopId,'astana-02')
 await act('geo')
 await act('minus')
 for(let i=0;i<12;i++)await act('minus')
 await visible('[data-marker=atyrau]')
 const before=(await ctx()).cityId
 await p.mouse.move(320,310);await p.mouse.down();await p.mouse.move(380,330,{steps:6});await p.mouse.up()
 assert.equal((await ctx()).cityId,before)
 // Ручное увеличение карты вокруг метки другого города.
 const point=await sel('[data-marker=atyrau]').boundingBox()
 await p.mouse.move(point.x+point.width/2,point.y+point.height/2)
 for(let i=0;i<5;i++){await p.mouse.wheel(0,-300);await p.waitForTimeout(70)}
 if(await sel('[data-cluster][data-marker=atyrau]').isVisible())await click('[data-cluster][data-marker=atyrau]')
 await wait('[data-marker=atyrau-02]')
 await click('[data-marker=atyrau-02] .placard')
 assert.equal((await ctx()).stopId,'atyrau-01')
 await act('list')
 await sel('input[type=search]').fill(' қаЗАҚ   ЕЛІ ')
 await act('pick:astana-02')
 await act('resume')
 assert.equal((await ctx()).stopId,'astana-02')
 await act('skip')
 await visible('.speech .prompt')
 assert.equal(await sel('.speech [data-act=record]').count(),0)
 assert.equal(await p.evaluate(()=>window.permissionRequests),0)
 await p.evaluate(()=>{
   const a=trip.beginExternalAttempt()
   const make=(a)=>({cityId:'astana',routeId:'astana-walk',stopId:'astana-03',attemptId:a.attemptId,taskId:a.taskId,transcript:'Тура жүр. Қиылыста оңға бұрыл.',scores:{completion:0,coherence:1,vocabulary:null},feedback:{kind:'missing_landmark',tip:'<b>Парк</b>',quote:'Тура жүр.',highlightIds:['park','bad-id']}})
   trip.cancelAttempt()
   const b=trip.beginExternalAttempt()
   if(!b.context.cityId||trip.showResult(make(a))||trip.showResult({...make(b),cityId:'atyrau'}))throw Error('Устаревший результат')
   if(!trip.showResult(make(b)))throw Error('Отказ при корректном ответе')
 })
 await seen('.speech mark','Тура жүр.')
 await seen('.tip','<b>Парк</b>')
 await act('finish');await visible('.postcard')
 assert.equal(await p.evaluate(()=>window.finished.length),1)
 await act('country')
 await p.evaluate(()=>trip.selectStop('almaty-03'))
 assert.equal((await ctx()).stopId,'almaty-01')
 assert.equal((await ctx()).progressByRoute['astana-walk'].card,true)
 console.log('Перенос между городами, ручное масштабирование, внешняя проверка ✓')
 await act('start')
 await key('[data-choose="1"]');await key('[data-choose="0"]')
 await act('advance')
 for(const [i,t] of ['07:00','07:10','07:25','07:45'].entries()){
  const times=await sel('.pic b').allTextContents(),index=times.indexOf(t)
  if(index!==i){
    await key('[data-index="'+i+'"] .pic');await key('[data-index="'+index+'"] .pic')
  }
 }
 await key('[data-act=check]');await act('advance')
 assert.deepEqual((await ctx()).sceneState.order,['wake','wash','eat','go'])
 await act('closeLesson');await act('country')
 await p.evaluate(()=>trip.selectStop('atyrau-01'))
 await act('start');await key('[data-choose="1"]')
 await act('advance')
 await key('[data-item=star]');await key('[data-act=close-detail]');await key('[data-act=open-bag]')
 await key('[data-item=book]');await key('[data-act=close-detail]')
 await key('[data-choose="1"]');await act('advance')
 await visible('.speech .bag')
 await act('closeLesson');await act('country')
 await act('nav2');await click('[data-a="practice:atyrau-01"]');await click('.catalog [data-choose="1"]')
 await act('nav0')
 await act('nav3');await act('prevMonth');await act('nextMonth');await visible('.postcard')
 console.log('Алматы и Атырау с клавиатуры, дневник, повтор ✓')
 await p.evaluate(()=>{trip.destroy();trip.destroy()})
 await p.goto(base+'jury.html')
 const stored=await p.evaluate(()=>JSON.stringify(localStorage))
 const quotes=[]
 for(let i=0;i<5;i++){
   await sel('section>button').nth(i).click()
   await visible('.banner');await visible('mark')
   const q=await sel('mark').textContent()
   assert.ok((await sel('.transcript').textContent()).includes(q));quotes.push(q)
   if(i===0){await visible('[data-place=park].highlight-place');await shot('jury-A')}
   if(i===1){assert.deepEqual(await sel('.map text').allTextContents(),['1','2']);await shot('jury-B')}
 }
 assert.notEqual(quotes[0],quotes[1])
 assert.equal(stored,await p.evaluate(()=>JSON.stringify(localStorage)))
 await sel('section>button').last().click();await visible('[data-act=record]')
 console.log('Пять примеров и отдельный возврат к записи ✓')
 await open(1366,768)
 await act('pick:astana');await goSpeech()
 await click('[data-act=words]')
 assert.equal(await p.evaluate(()=>permissionRequests),0)
 await click('[data-act=record]');await seen('.notice','Разреши доступ')
 await p.evaluate(()=>{window.nativeRecorder=window.MediaRecorder;window.MediaRecorder=undefined})
 await click('[data-act=record]');await seen('.notice','недоступна')
 // Реальный MediaRecorder, но вместо микрофона используется синтетический тестовый поток.
 await p.evaluate(()=>{
  window.MediaRecorder=window.nativeRecorder
  navigator.mediaDevices.getUserMedia=async()=>{
   const audio=new AudioContext({sinkId:{type:'none'}})
   await audio.resume()
   const oscillator=audio.createOscillator(),dest=audio.createMediaStreamDestination()
   oscillator.connect(dest);oscillator.start()
   window.stream=dest.stream
   return dest.stream
  }
 })
 await click('[data-act=record]');await wait('[data-act=stop]')
 await act('closeLesson');await act('stay')
 await visible('[data-act=stop]')
 await p.waitForTimeout(420);await click('[data-act=stop]')
 await wait('audio')
 await seen('.rec','Проверка пока не подключена')
 assert.equal(await p.evaluate(()=>stream.getTracks()[0].readyState),'ended')
 await sel('audio').evaluate(a=>{a.muted=true;return a.play()})
 await wait('[data-a=finish]')
 await act('finish')
 await seen('.postcard','Без оценки')
 await p.reload();await act('pick:astana');await visible('[data-a=resume]')
 await act('resume');await click('[data-act=record]');await wait('[data-act=record]')
 await act('closeLesson')
 await act('country')
 console.log('Отказ, отсутствие API, запись синтетического потока, воспроизведение и восстановление ✓')
 await p.goto(dev+'examples/plain.html')
 await click('#outside');await seen('#outside','Работает')
 assert.equal(await sel('#outside').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(128, 0, 128)')
 await p.evaluate(()=>{
    const el=document.createElement('div')
    el.id='another';el.style.height='600px';document.body.append(el)
    const y=QazaqJol.mount(el,{initialCityId:'almaty',panelSide:'left'})
    if(y.getContext().cityId!=='almaty'||trip.getContext().cityId!==null)throw Error('Связанные экземпляры')
    y.destroy();y.destroy()
 })
 await p.goto(dev+'tests/react.html')
 await wait('#test .terrain')
 await click('#toggle');assert.equal(await sel('#test .terrain').count(),0)
 await click('#toggle');await wait('#test .terrain')
 assert.equal(await sel('#test .terrain').count(),1)
 console.log('Изоляция и React StrictMode ✓')
 await open(1366,768,{reducedMotion:'no-preference'})
 await mount('{}')
 await p.evaluate(()=>{trip.selectCity('astana');trip.selectCity('atyrau');trip.selectCity('almaty')})
 await p.waitForTimeout(1470)
 assert.equal((await ctx()).stopId,'almaty-01')
 assert.equal(await sel('.hero:visible').count(),1)
 await act('next');await p.mouse.move(400,340);await p.mouse.down();await p.mouse.move(458,400,{steps:4});await p.mouse.up()
 await p.waitForTimeout(1000)
 assert.equal((await ctx()).cityId,'atyrau')
 await act('center')
 await act('start');await wait('[data-choose="1"]')
 await act('skip');await wait('.mini-scene')
 assert.equal((await ctx()).stopId,'atyrau-02')
 console.log('Быстрая смена цели и анимация прогулки ✓')
 await open(360,800)
 await p.evaluate(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('Нет хранилища')}}))
 await mount()
 await p.mouse.click(75,165)
 await act('plus')
 const changed=await sel('.terrain').evaluate(el=>{
   const before=el.querySelector('.world g').getAttribute('transform')
   for(const [type,id,x] of [['down',1,135],['down',2,210],['move',2,268],['up',2,268],['up',1,135]]){
    el.dispatchEvent(new PointerEvent('pointer'+type,{pointerType:'touch',pointerId:id,clientX:x,clientY:300,button:0,buttons:1,bubbles:true}))
   }
   return before!==el.querySelector('.world g').getAttribute('transform')
 })
 assert.equal(changed,true)
 await p.setViewportSize({width:800,height:360})
 await p.waitForTimeout(220)
 assert.equal((await ctx()).cityId,null)
 await p.setViewportSize({width:360,height:800})
 await p.evaluate(()=>trip.selectStop('astana-03'))
 await seen('.toast','точка 3')
 assert.equal((await ctx()).stopId,'astana-01')
 await act('geo');await act('path')
 assert.equal((await ctx()).stopId,'astana-01')
 await goSpeech()
 await p.evaluate(()=>{
   navigator.mediaDevices.getUserMedia=async()=>{
   const audio=new AudioContext({sinkId:{type:'none'}});await audio.resume()
   const oscillator=audio.createOscillator(),dest=audio.createMediaStreamDestination()
   oscillator.connect(dest);oscillator.start()
   return dest.stream
   }
 })
 await click('[data-act=record]');await wait('[data-act=stop]')
 await p.waitForTimeout(400);await click('[data-act=stop]');await wait('audio')
 await sel('audio').evaluate(a=>{a.muted=true;return a.play()});await wait('[data-a=finish]');await act('finish')
 assert.equal((await ctx()).progressByRoute['astana-walk'].card,true)
 console.log('Два касания, поворот окна, маршрут без хранилища ✓')
 await open(1366,768)
 await mount()
 const zoomCity=async city=>{
   const pin=await sel('[data-marker='+city+']').boundingBox()
   await p.mouse.move(pin.x+pin.width/2,pin.y+pin.height/2)
   for(let i=0;i<4;i++){await p.mouse.wheel(0,-300);await p.waitForTimeout(90)}
   if(await sel('[data-cluster][data-marker='+city+']').isVisible())await click('[data-cluster][data-marker='+city+']')
   await wait('[data-marker='+city+'-03]')
 }
 for(const child of ['b','.placard','.placard svg']){
   await zoomCity('almaty')
   const rect=await sel('[data-marker=almaty-03] > '+child).first().boundingBox()
   await p.mouse.click(rect.x+rect.width/2,rect.y+rect.height/2)
   assert.equal((await ctx()).stopId,'almaty-01')
   await seen('.toast','точку 3')
   await act('country')
 }
 await sel('input[type=search]').fill('Вознесенский')
 await act('pick:almaty-03')
 assert.equal((await ctx()).stopId,'almaty-01')
 await act('country')
 await p.evaluate(()=>trip.selectStop('almaty-03'))
 assert.equal((await ctx()).stopId,'almaty-01')
 await act('country')
 console.log('Пять способов выбора третьей точки Алматы ✓')
 await click('[data-marker=atyrau]');await act('geo')
 for(let i=0;i<13;i++)await act('minus')
 await p.mouse.move(286,351);await p.mouse.down();await p.mouse.move(347,405,{steps:10});await p.mouse.up()
 await zoomCity('astana')
 assert.equal((await ctx()).cityId,'atyrau')
 await click('[data-marker=astana-03] > b')
 await seen('.toast','точку 3')
 assert.equal((await ctx()).stopId,'astana-01')
 await key('[data-a=start]');await key('[data-choose="1"]');await key('[data-a=advance]')
 for(const i of [0,1,1,2])await key('[data-choose="'+i+'"]')
 await key('[data-a=advance]')
 await p.evaluate(()=>{
   navigator.mediaDevices.getUserMedia=async()=>{
    const audio=new AudioContext({sinkId:{type:'none'}});await audio.resume()
    const source=audio.createOscillator(),dest=audio.createMediaStreamDestination()
    source.connect(dest);source.start();return dest.stream
   }
 })
 await key('[data-act=record]');await wait('[data-act=stop]')
 await p.waitForTimeout(450);await key('[data-act=stop]');await wait('audio')
 await sel('audio').evaluate(a=>{a.muted=true;return a.play()});await wait('[data-a=finish]');await act('finish')
 await visible('.postcard');await act('country');await click('[data-marker=almaty]')
 assert.equal((await ctx()).stopId,'almaty-01')
 assert.equal((await ctx()).progressByRoute['astana-walk'].self,true)
 console.log('Контрольный путь Атырау → Астана №3 → №1 → запись → Алматы ✓')
 assert.deepEqual(errors,[])
} catch(err){
 console.error(errors)
 if(p&&!p.isClosed()){console.log(p.url());await shot('failed')}
 throw err
} finally{await browser.close();await server.close()}



