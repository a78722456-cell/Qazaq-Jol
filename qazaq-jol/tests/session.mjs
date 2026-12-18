import {chromium} from 'playwright'
import assert from 'node:assert/strict'

const base=process.env.TEST_ATLAS
assert.match(base||'',/^http:\/\/127\.0\.0\.1:\d+\/$/)
assert.ok(process.env.TEST_BROWSER_PROFILE)
let context
async function reopen(){
 await context?.close()
 context=await chromium.launchPersistentContext(process.env.TEST_BROWSER_PROFILE,{
  executablePath:process.env.CHROMIUM_PATH,args:['--mute-audio']
 })
 context.setDefaultTimeout(10000)
 const page=await context.newPage()
 await page.goto(base)
 return page
}
async function authenticate(page,register){
 await page.waitForSelector('#auth')
 if(register)await page.fill('#auth [name=name]','Алия')
 else{
  await page.click('#switchAuth')
  await page.uncheck('#auth [name=remember]')
 }
 await page.fill('#auth [name=login]','remember-test')
 await page.fill('#auth [name=password]','browser-test')
 await page.evaluate(()=>{
  const original=window.fetch
  window.fetch=async(...args)=>{
   const response=await original(...args)
   if(/\/(register|login)$/.test(args[0])){
    sessionStorage.setItem('test_token_in_json',String('token' in await response.clone().json()))
   }
   return response
  }
 })
 await page.click('#auth [type=submit]')
 await page.waitForSelector('#tryLesson')
 assert.equal(await page.evaluate(()=>sessionStorage.getItem('test_token_in_json')),'false')
 assert.ok(await page.evaluate(()=>!sessionStorage.getItem('qjSession')&&!localStorage.getItem('qjSession')))
}
try{
 let page=await reopen()
 await authenticate(page,true)
 const cookie=(await context.cookies()).find(c=>c.name.startsWith('qj_school_'))
 assert.ok(cookie?.httpOnly&&cookie.sameSite==='Strict'&&cookie.path==='/api/school/')
 assert.ok(Math.abs(cookie.expires-Date.now()/1000-7*86400)<60)
 page=await reopen()
 await page.waitForSelector('#tryLesson')
 assert.match(await page.innerText('#welcome'),/Алия/)
 const other=await context.newPage()
 await other.goto(base)
 await other.waitForSelector('#tryLesson')
 await page.click('#exitTrial')
 await page.waitForSelector('#auth')
 await other.waitForSelector('#auth')
 assert.ok(!(await context.cookies()).some(c=>c.name.startsWith('qj_school_')))
 await authenticate(page,false)
 assert.equal((await context.cookies()).find(c=>c.name.startsWith('qj_school_')).expires,-1)
 page=await reopen()
 await page.waitForSelector('#auth')
 console.log('OK persistent login, logout across tabs, shared computer mode')
}finally{await context?.close()}
