import { test } from 'node:test'
import assert from 'node:assert/strict'
import { grade, studyPlan, progress, addDays } from '../src/learning.js'

test('numerical answers handle units, signs and tolerances', () => {
  const step = {answer: -2.5, unit:'kN', tolerance:.02}
  assert.equal(grade(step, '−2501 N'), true)
  assert.equal(grade(step, '-2,50 kN'), true)
  assert.equal(grade(step, '2,5'), false)
  assert.equal(grade(step, '-2,5 MPa'), false)
  assert.equal(grade({answer: 36, unit:'MPa'}, '36 N/mm²'), true)
  assert.equal(grade({answer: 36, unit:'MPa'}, '36 mPa'), false)
  assert.equal(grade({answer: 36, unit:'mm⁴'}, '36 mm^4'), true)
  assert.equal(grade({options:['a','b','c'], correct:[0,2]}, [2,0]), true)
  assert.equal(grade({options:['a','b','c'], correct:[0,2]}, [2]), false)
})
test('plans respect budget and reserve a final review', () => {
  const topics = ['a','b','c'].map((id,i)=>({id,title:id,priority:i ? 'navaden' : 'visok'}))
  const exercises = [{id:'lecture',topic:'a',origin:'primer'},{id:'exam',topic:'a',origin:'stari rok'}]
  const plan = studyPlan(topics, exercises, '2026-12-07', '2026-12-15', 35)
  assert.equal(plan.rows.length, 6)
  assert.equal(plan.rows[0].exercise,'lecture')
  assert.equal(plan.rows[1].exercise,'exam')
  assert.ok(plan.rows.at(-1).final)
  assert.ok(plan.rows.every(row=>row.blocks.reduce((sum,b)=>sum+b.minutes,0)===35))
  assert.equal(studyPlan(topics, exercises, '2026-12-07', '2026-12-08', 15).omitted.length, 3)
  assert.equal(addDays('2026-12-31', 1),'2027-01-01')
})
test('an explanation alone is insufficient and independent variants on two days count', () => {
  const exercise = {id:'x',topic:'a',origin:'nova vaja'}
  const first = {type:'completion',topic:'a',exercise:'x',day:'2026-12-07',independent:true,at:'1'}
  assert.equal(progress('a', [{type:'view',topic:'a'}], [exercise]), 'Novo')
  assert.equal(progress('a', [first], [exercise]), 'Samostojno')
  assert.equal(progress('a', [first,{...first,day:'2026-12-08',at:'2'}], [exercise]), 'Utrjeno')
  assert.equal(progress('a', [first,{type:'attempt',topic:'a',at:'3'},{type:'attempt',topic:'a',at:'4'}], [exercise]), 'Ponovi po napakah')
})
