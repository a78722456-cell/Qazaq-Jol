import test from 'node:test'
import assert from 'node:assert/strict'
import {cities,validate,norm} from '../src/data/routes.ts'
import {Journey,restore,day} from '../src/journey/model.ts'
const lessons=['route-library','lost-backpack','morning-story']
test('Каталог, координаты и поиск',()=>{
 validate(cities,lessons)
 const copy=structuredClone(cities);copy[2].stops[0].coordinates.reverse()
 assert.throws(()=>validate(copy,lessons))
 assert.equal(norm('  Қазақ   Елі '),norm('Казак ели'))
})
test('Чужая третья точка переводит к старту. Камера не засчитывает шаги',()=>{
 const j=new Journey()
 assert.equal(j.total,0)
 for(const c of cities){
   const result=j.select(c.cityId+'-03')
   assert.equal(result.type,'redirect')
   assert.equal(j.city,c);assert.equal(j.stop.stopId,c.orderedStopIds[0]);assert.equal(j.total,0)
   assert.equal(j.advance(),false)
   j.country()
 }
 assert.equal(j.select('atyrau-01').type,'entry')
 assert.equal(j.select('fake').type,'unknown')
 assert.equal(j.city.cityId,'atyrau')
})
test('Активный путь, прогресс Астаны, запрет прыжка, явное продолжение',()=>{
 const j=new Journey()
 j.select('astana');j.start()
 assert.equal(j.select('astana-02').type,'blocked')
 j.prepare(false)
 assert.equal(j.select('astana-03').type,'blocked')
 assert.equal(j.select('astana-02').type,'move')
 assert.equal(j.index,1)
 assert.equal(j.select('atyrau-02').type,'redirect')
 assert.equal(j.index,0);assert.equal(j.total,1)
 j.select('astana');assert.equal(j.index,0);j.start(true)
 assert.equal(j.index,1);assert.equal(j.select('astana-01').type,'repeat')
 assert.equal(j.index,1)
 j.prepare(true);j.advance()
 assert.equal(j.progress.steps[1],'skipped')
 assert.equal(j.finish(),false)
 j.answer('checked');assert.equal(j.finish(),true);assert.equal(j.finish(),false)
 assert.equal(j.total,3)
})
test('Повтор и восстановление, один день и одна открытка',()=>{
 let j=new Journey()
 for(let n=0;n<2;n++){
   j.select('almaty');j.start()
   j.prepare(true);j.advance();j.prepare(false);j.advance();j.answer('self');j.finish()
   j=new Journey(restore(JSON.stringify(j.data)))
 }
 assert.equal(j.data.days.length,1)
 assert.equal(j.total,3)
 assert.equal(j.data.attempts,2)
 assert.equal(j.data.routes['almaty-walk'].card,true)
 assert.equal(day(new Date('2026-12-31T19:10:00Z')),'2027-01-01')
 assert.equal(new Journey(restore('junk')).total,0)
 assert.equal(new Journey(restore('{"routes":null}')).total,0)
})
