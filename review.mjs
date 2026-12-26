import {readFileSync} from 'node:fs'
import {paired,reviewClaim} from './decision.mjs'
import {loadIndex} from './rule-index.mjs'

try {
  const index=loadIndex()
  if(process.argv[2]){
    const {events,claim}=JSON.parse(readFileSync(process.argv[2],'utf8'))
    const result=reviewClaim(events,claim,index)
    console.log(JSON.stringify(result,null,2))
    if(result.status!=='MATCH')process.exitCode=2
  }else{
    const early={tenant:'sample',id:'reminder',action:'SUPPRESS',audit:null,receipts:[index.K03.receiptId]}
    const late={...early,action:'WOULD_SEND',audit:'LATE_STOP',
      receipts:[index.K05.receiptId,index.K01.receiptId,index.K03.receiptId]}
    const cases=[
      ['Arrival 5, dispatch 6',paired(5),early,'MATCH'],
      ['Arrival 11, dispatch 6',paired(11),late,'MATCH'],
      ['Same receipts, unsupported early action',paired(11),early,'HOLD'],
      ['Valid reply receipt, wrong opt-out rule',paired(5),{...early,receipts:[index.K02.receiptId]},'HOLD'],
      ['Arrival 6, stop first',paired(6,true),early,'MATCH'],
      ['Arrival 6, job first',paired(6,false),late,'MATCH']
    ]
    for(const [label,events,claim,expected] of cases){
      const result=reviewClaim(events,claim,index)
      if(result.status!==expected)throw Error('Unexpected demonstration result')
      console.log(result.status.padEnd(7),label,'|',result.reason??result.decision.action)
    }
  }
}catch{console.error('Cannot review. Check the synthetic input and the saved evidence.');process.exitCode=1}
