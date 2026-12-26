import test from 'node:test'
import assert from 'node:assert/strict'
import {replay} from './engine.mjs'
import {paired,reviewClaim,rulesFor,witnesses} from './decision.mjs'
import {loadIndex} from './rule-index.mjs'
import {incident,event} from './fixture.mjs'

const index=loadIndex()
const ids=(...rules)=>rules.map(key=>index[key].receiptId)
const claim=(id,action,audit,...rules)=>({id,tenant:'sample',action,audit,receipts:ids(...rules)})

test('same stop time and job, different arrival order including exact ties',()=>{
  const blocked=claim('reminder','SUPPRESS',null,'K03')
  const late=claim('reminder','WOULD_SEND','LATE_STOP','K01','K03','K05')
  for(const [at,first,expected,wrong] of [[5,true,blocked,late],[6,true,blocked,late],
     [6,false,late,blocked],[11,false,late,blocked]]){
    const log=paired(at,first)
    assert.equal(reviewClaim(log,expected,index).status,'MATCH')
    assert.equal(reviewClaim(log,wrong,index).status,'HOLD')
  }
})

test('each of the five required rules refuses each of the other four genuine receipts',()=>{
  const samples={
    K01:claim('a1','WOULD_SEND','LATE_STOP','K05','K01','K02'),
    K02:claim('a2','SUPPRESS',null,'K02'),
    K03:claim('b3','SUPPRESS',null,'K03'),
    K04:claim('retry','DUPLICATE',null,'K04'),
    K05:claim('b1','WOULD_SEND','UNCERTAIN','K05','K01','K03')
  }
  let attempts=0
  for(const [required,c] of Object.entries(samples)){
    assert.equal(reviewClaim(incident,c,index).status,required==='K05'?'REVIEW':'MATCH')
    for(const other of Object.keys(index)){
      if(required===other)continue
      const receipts=c.receipts.map(id=>id===index[required].receiptId?index[other].receiptId:id)
      assert.equal(reviewClaim(incident,{...c,receipts},index).status,'HOLD')
      attempts++
    }
  }
  assert.equal(attempts,20)
})

test('uncertainty goes to review and a stronger claim cannot borrow the same citations',()=>{
  const c=claim('b1','WOULD_SEND','UNCERTAIN','K05','K01','K03')
  for(const patch of [{audit:'LATE_STOP'},{receipts:ids('K01')},{receipts:[...c.receipts,...ids('K04')]},
    {id:'missing'},{tenant:'another'},{extra:'unsupported'},{audit:null},{receipts:[]}])
    assert.equal(reviewClaim(incident,{...c,...patch},index).status,'HOLD')
  assert.equal(reviewClaim(incident,c,index).status,'REVIEW')
  const unrelated=claim('c1','WOULD_SEND','NO_STOP_IN_LOG','K01','K02','K03','K05')
  assert.equal(reviewClaim(incident,unrelated,index).status,'MATCH')
  assert.equal(reviewClaim(incident,{...unrelated,receipts:ids('K05')},index).status,'HOLD')
  assert.equal(reviewClaim(incident,unrelated,{}).status,'HOLD')
})

test('each witness falls inside its interval and explains one feasible ordering',()=>{
  for(let a=0;a<=11;a++)for(let b=a;b<=11;b++)for(let t=0;t<=12;t++){
    const ticks=Array.from({length:b-a+1},(_,i)=>a+i)
    const w=witnesses(a,b,t)
    assert.equal(w.byDispatch,ticks.filter(x=>x<=t).at(-1)??null)
    assert.equal(w.afterDispatch,ticks.find(x=>x>t)??null)
  }
  assert.throws(()=>witnesses(5,3,6))
})

test('two independent stops: enumerate actual event times across scopes and arrival orders',()=>{
  // Independently enumerate possible worlds instead of reusing the engine bounds checks.
  const intervals=[]
  for(let lo=0;lo<=4;lo++)for(let hi=lo;hi<=4;hi++)intervals.push({lo,hi})
  const ticks=i=>Array.from({length:i.hi-i.lo+1},(_,k)=>i.lo+k)
  const scopes=[['reply',{},true],['reply',{campaign:'B'},false],['optout',{campaign:'B'},true],
    ['optout',{tenant:'other'},false],['optout',{contact:'other'},false]]
  let count=0
  for(const a of intervals)for(const b of intervals)for(const t of [1,2,3])
    for(const [ta,sa,appliesA] of scopes)for(const [tb,sb,appliesB] of scopes) {
      const outcomes=new Set()
      for(const x of ticks(a))for(const y of ticks(b))
        outcomes.add((appliesA && x<=t)||(appliesB && y<=t))
      const expected=outcomes.size===2?'UNCERTAIN':outcomes.has(true)?'LATE_STOP':'NO_STOP_IN_LOG'
      const job=event('dispatch','d',t)
      const stops=[event(ta,'a',5,{...a,...sa}),event(tb,'b',5,{...b,...sb})]
      for(const [one,two] of [stops,[...stops].reverse()]){
        const row=replay([job,one,two]).decisions[0]
        assert.equal(row.action,'WOULD_SEND')
        assert.equal(row.audit,expected)
        assert.ok(rulesFor(row).includes('K01'))
        count++
      }
    }
  assert.equal(count,33750)
})
