import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync, readdirSync} from 'node:fs'
import {replay} from './engine.mjs'
import {event as e, incident} from './fixture.mjs'

test('incident has two definite delayed stops and one genuinely ambiguous outcome',()=>{
  const {decisions, handoffs, retries}=replay(incident)
  assert.deepEqual(decisions.map(d=>[d.id,d.action,d.audit ?? '-',d.evidence?.id ?? d.reason.rule]),[
    ['a1','WOULD_SEND','LATE_STOP','reply1'],
    ['b1','WOULD_SEND','UNCERTAIN','stop1'],
    ['a2','SUPPRESS','-','K02'],
    ['b2','WOULD_SEND','LATE_STOP','stop1'],
    ['b3','SUPPRESS','-','K03'],
    ['c1','WOULD_SEND','NO_STOP_IN_LOG','K05'],
    ['retry','DUPLICATE','-','K04']
  ])
  assert.equal(handoffs.length,1)
  assert.equal(handoffs[0].trigger,'reply1')
  assert.equal(retries,1)
})

test('all 330 interval and dispatch cases agree with enumerated possible event ticks',()=>{
  let cases=0
  for(let lo=0;lo<=9;lo++) for(let hi=lo;hi<=9;hi++) for(let t=2;t<=7;t++){
    const times=Array.from({length:hi-lo+1},(_,n)=>lo+n)
    const outcomes=new Set(times.map(when=>when<=t))
    const expected=outcomes.size===2?'UNCERTAIN':outcomes.has(true)?'LATE_STOP':'NO_STOP_IN_LOG'
    const result=replay([e('dispatch','a',t),e('optout','b',10,{lo,hi})])
    assert.equal(result.decisions[0].audit,expected)
    cases++
  }
  assert.equal(cases,330)
})

test('same-clock tie before and after ingest produces distinct local evidence',()=>{
  const reply=e('reply','r',5), send=e('dispatch','s',5)
  assert.equal(replay([reply,send]).decisions[0].action,'SUPPRESS')
  assert.equal(replay([send,reply]).decisions[0].audit,'LATE_STOP')
})

test('eight pending steps stop immediately while the mirror lags, even on duplicate replies',()=>{
  const events=[e('reply','r',1),e('reply','r',2,{lo:1,hi:1}),e('reply','r2',3),
    ...Array.from({length:8},(_,i)=>e('dispatch','j'+i,i+4)),e('mirror','ack',15)]
  const r=replay(events)
  assert.equal(r.handoffs.length,1)
  assert.equal(r.retries,1)
  assert.equal(r.decisions.filter(d=>d.action==='SUPPRESS').length,8)
})

test('another tenant, contact, or campaign does not inherit a reply',()=>{
  const inputs=[{tenant:'other'},{contact:'other'},{campaign:'other'}]
  for(const input of inputs){
    const result=replay([e('reply','rep',1),e('dispatch','job',2,input)])
    assert.equal(result.decisions[0].audit,'NO_STOP_IN_LOG')
  }
})

test('opt-outs cross campaigns only within a contact and tenant',()=>{
  const result=replay([e('reply','r',1),e('optout','o',2),e('dispatch','j',3),
    e('dispatch','j2',4,{campaign:'B'}),e('dispatch','j3',5,{contact:'other'}),
    e('dispatch','j',6,{tenant:'other'})])
  assert.deepEqual(result.decisions.map(x=>x.reason.rule),['K03','K03','K05','K05'])
})

test('read, delivery and CRM receipts are not replies, in any order',()=>{
  function permutations(xs){
    return xs.length?xs.flatMap((x,i)=>permutations(xs.filter((_,j)=>i!==j)).map(rest=>[x,...rest])):[[]]
  }
  for(const types of permutations(['read','delivered','mirror','dispatch'])){
    const result=replay(types.map((type,i)=>e(type,'id'+i,i)))
    assert.equal(result.handoffs.length,0)
    assert.equal(result.decisions[0].audit,'NO_STOP_IN_LOG')
  }
})

test('later evidence changes the audit only, and a certain stop outranks ambiguity',()=>{
  const send=e('dispatch','s',3)
  const a=replay([send])
  const b=replay([send,e('optout','o',4,{lo:1,hi:4}),e('reply','r',5,{lo:2,hi:2})])
  assert.equal(a.decisions[0].action,b.decisions[0].action)
  assert.deepEqual(b.decisions[0].evidence,{id:'r',rule:'K02'})
})

test('reject conflicting IDs, unknown fields, unsafe timestamps and non-monotonic input',()=>{
  const invalid=[
    [e('reply','e',1),e('read','e',2)],
    [e('read','e',1,{text:'unneeded'})],
    [e('write','e',1)],
    [e('reply','e',2,{lo:2,hi:1})],
    [e('reply','e',2,{hi:3})],
    [e('dispatch','e',3,{lo:2})],
    [e('reply','e',Number.MAX_SAFE_INTEGER+1)],
    [e('read','x',2),e('delivered','y',1)],
    [e('read','x',2,{tenant:''})],
    [null]
  ]
  for(const bad of invalid)assert.throws(()=>replay(bad))
  assert.throws(()=>replay({}))
})

test('exactly one public note per rule and one search anchor per demo query',()=>{
  const here=new URL('./knowledge/',import.meta.url)
  const docs=readdirSync(here).map(f=>readFileSync(new URL(f,here),'utf8'))
  assert.equal(docs.length,5)
  for(let i=1;i<=5;i++)assert.equal(docs.filter(t=>t.startsWith('# K0'+i+' |')).length,1)
  for(const phrase of ['delayed evidence','reply suppression','opt-out scope','receipt and duplicate','dispatch fence'])
    assert.equal(docs.filter(t=>t.toLowerCase().includes(phrase)).length,1)
})
