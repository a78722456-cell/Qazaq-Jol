import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--disable-gpu','--mute-audio']})
try {
 for(const width of [1366,390]){
  const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'})
  page.setDefaultTimeout(5000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto('http://127.0.0.1:8770/jury.html')
  for(const [i,stem,score] of [[0,'route-09',['1 / 2','2 / 2','2 / 2']],[1,'route-10',['2 / 2','0 / 2','2 / 2']]]){
   await page.locator('section>button').nth(i).click()
   const sound=page.locator('#audio audio')
   await sound.waitFor()
   const duration=await sound.evaluate(async audio=>{audio.muted=true;await audio.play();return audio.duration})
   assert.ok(duration>6 && duration<7)
   await sound.evaluate(a=>{a.playbackRate=3});await page.waitForFunction(()=>document.querySelector('audio').ended)
   await sound.evaluate(a=>{a.currentTime=0;a.muted=false;a.playbackRate=1})
   assert.equal(await page.locator('.transcript').innerText(),readFileSync('../private/'+stem+'.txt','utf8').trim())
   assert.deepEqual(await page.locator('.score b').allTextContents(),score)
   assert.equal(await page.locator('[data-place=park].highlight-place').innerText(),'Саябақ')
   if(i===1)assert.deepEqual(await page.locator('.map text').allTextContents(),['1','2'])
   await page.locator('[data-place=park]').click()
   assert.match(await page.locator('.scene-note').innerText(),/Саябақ — Парк/)
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   console.log(width,stem,duration,await page.locator('mark').innerText())
   await page.screenshot({path:'../private/'+stem+'-'+width+'.png',fullPage:true})
  }
  await page.locator('section>button').nth(2).click()
  assert.equal(await page.locator('audio').count(),0)
  assert.deepEqual(errors,[])
  await page.close()
 }
}finally{await browser.close()}

