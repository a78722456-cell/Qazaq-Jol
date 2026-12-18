// Только тесты. Ни одна попытка не выходит за пределы этой страницы.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {createServer} from 'vite'
const server=await createServer({server:{port:5197,host:'127.0.0.1'}})
await server.listen()
const origin=server.resolvedUrls.local[0]
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--disable-gpu','--autoplay-policy=no-user-gesture-required']})
const errors=[]
const p=await b.newPage({reducedMotion:'reduce'})
p.on('pageerror',e=>errors.push(e.message))
const act=id=>p.locator('[data-a="'+id+'"]:visible').first().click()
const hit=id=>p.locator('[data-act="'+id+'"]').click()
const wait=s=>p.locator(s).first().waitFor({timeout:5000})
const speech=async()=>{await act('start');await act('skip');await act('skip');await wait('.speech .prompt')}
p.setDefaultTimeout(5000)
try{
 await p.goto(origin+'examples/plain.html')
 await p.evaluate(async()=>{
  trip.destroy()
  window.trackCount=0
  window.api=await import('/examples/internal.js')
  window.parentApi=await import('/examples/external.js')
  window.audioCtx=new AudioContext()
  await audioCtx.resume()
  navigator.mediaDevices.getUserMedia=async()=>{
    window.trackCount++
    const dest=audioCtx.createMediaStreamDestination(),osc=audioCtx.createOscillator()
    osc.connect(dest);osc.start();window.lastStream=dest.stream
    return dest.stream
  }
  window.payload=a=>({
    attemptId:a.attemptId,taskId:a.taskId,cityId:a.context.cityId,routeId:a.context.routeId,stopId:a.context.stopId,
    transcript:'Тура жүр.',scores:{completion:1,coherence:1,vocabulary:2},feedback:{kind:'custom',quote:'Несовпадение',tip:'Добавь ориентир.'}
  })
  window.calls=[]
  window.fetch=(url,{body,signal})=>new Promise(resolve=>{
    const a=JSON.parse(body.get('metadata'))
    if(!body.get('audio').size||a.audioBlob||!a.context.stopId)throw Error('Ошибка формата')
    calls.push({a,signal,size:body.get('audio').size,resolve:(ok)=>resolve({ok,status:ok?200:500,json:async()=>payload(a)})})
  })
  window.widget=api.installInternal(document.querySelector('#journey'),'test-only',{initialCityId:'astana'})
 })
 await speech()
 await p.locator('[data-act=record]').evaluate(el=>{el.click();el.click()})
 await wait('[data-act=stop]')
 assert.equal(await p.evaluate(()=>trackCount),1)
 await p.evaluate(()=>widget.selectCity('almaty'))
 await act('stay');assert.equal(await p.evaluate(()=>widget.getContext().cityId),'astana')
 await p.evaluate(()=>widget.selectCity('almaty'))
 await act('discard')
 assert.equal(await p.evaluate(()=>lastStream.getTracks()[0].readyState),'ended')
 await p.evaluate(()=>widget.selectCity('astana'));await speech()
 await hit('record');await wait('[data-act=stop]');await p.waitForTimeout(320);await hit('stop')
 await wait('audio')
 await p.evaluate(()=>{window.confirm=()=>true})
 await hit('redo')
 await wait('[data-act=stop]')
 assert.equal(await p.evaluate(()=>trackCount),3)
 if(!process.env.QUICK){
   const start=Date.now()
   await p.locator('audio').waitFor({timeout:65000})
   const elapsed=Date.now()-start
   assert.ok(elapsed>57000&&elapsed<63500)
   console.log('Остановка, мс',elapsed)
 }else{await p.waitForTimeout(500);await hit('stop')}
 await wait('[data-act=send]')
 assert.equal(await p.evaluate(()=>calls.length),0)
 await p.locator('[data-act=send]').evaluate(el=>{el.click();el.click()})
 assert.equal(await p.evaluate(()=>calls.length),1)
 await p.evaluate(()=>calls[0].resolve(false))
 await wait('.notice')
 await hit('send');await hit('abort');await hit('send')
 await p.evaluate(()=>calls[1].resolve(true))
 await wait('[data-act=abort]')
 assert.equal(await p.evaluate(()=>calls[1].signal.aborted&&calls[0].a.attemptId===calls[2].a.attemptId),true)
 await p.evaluate(()=>calls[2].resolve(true))
 await wait('.speech .result')
 assert.equal(await p.locator('mark').count(),0)
 await hit('retry');await hit('record');await wait('[data-act=stop]')
 await p.waitForTimeout(300);await hit('stop');await hit('send')
 await p.evaluate(()=>widget.selectStop('atyrau-03'));await act('discard')
 await p.evaluate(()=>calls[3].resolve(true))
 assert.equal(await p.evaluate(()=>widget.getContext().stopId),'atyrau-01')
 assert.equal(await p.locator('.result').count(),0)
 await p.evaluate(()=>{
   window.MediaRecorder=class {
    static isTypeSupported(){return true}
    start(){this.state='recording'}
    stop(){this.state='inactive';this.ondataavailable({data:new Blob([])});this.onstop()}
   }
 })
 await speech();await hit('record');await hit('stop')
 assert.match(await p.locator('.notice').textContent(),/пустая/)
 await p.evaluate(()=>{
  widget.destroy()
  window.session=parentApi.installExternal(document.querySelector('#journey'),async a=>payload(a),{initialCityId:'almaty'})
 })
 await speech()
 const prev=await p.evaluate(()=>trackCount)
 await hit('external');await wait('.speech .result')
 assert.equal(await p.evaluate(()=>trackCount),prev)
 await p.evaluate(()=>{
   session.destroy();session.destroy()
   window.session=parentApi.installExternal(document.querySelector('#journey'),(a,signal)=>new Promise(resolve=>{
     window.inFlight=signal
     window.releaseLate=()=>resolve(payload(a))
   }),{initialCityId:'almaty'})
 })
 await speech();await hit('external')
 await p.evaluate(()=>{session.destroy();session.destroy();releaseLate();audioCtx.close()})
 assert.equal(await p.evaluate(()=>inFlight.aborted),true)
 assert.equal(await p.locator('.terrain').count(),0)
 assert.deepEqual(errors,[])
 console.log('Переход, удаление, повтор, отправка, отмена, пустой Blob, обработчики internal и external ✓')
}finally{await b.close();await server.close()}
