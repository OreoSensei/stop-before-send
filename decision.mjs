// Only compare synthetic event logs. A receipt describes a retrieval, never a customer.
import {replay} from './engine.mjs'
import {event} from './fixture.mjs'

export function paired(arrival, before = true) {
  const opt=event('optout','stop',arrival,{lo:5,hi:5})
  const job=event('dispatch','reminder',6,{campaign:'B'})
  return (before ? [opt,job] : [job,opt]).sort((a,b)=>a.at-b.at)
}

// Give each side of an ambiguous ordering a concrete possible tick.
export function witnesses(lo,hi,t) {
  if (![lo,hi,t].every(n=>Number.isSafeInteger(n)&&n>=0) || lo>hi)
    throw Error('Invalid inclusive bounds')
  return {byDispatch:lo<=t?Math.min(hi,t):null,afterDispatch:hi>t?Math.max(lo,t+1):null}
}

export function rulesFor(row) {
  const rules=[row.reason.rule,row.timingRule,row.evidence?.rule].filter(Boolean)
  // A negative finding needs the timing and scope definitions too.
  if(row.audit==='NO_STOP_IN_LOG') rules.push('K01','K02','K03')
  return [...new Set(rules)]
}

// Validate one worker claim against a complete ordered log and a trusted rule index.
// Closed vocabulary prevents a free-text answer from borrowing an unrelated citation.
export function reviewClaim(events, claim, index) {
  const hold=reason=>({status:'HOLD',reason})
  if(!claim || typeof claim!=='object' || !Array.isArray(claim.receipts) ||
    typeof claim.tenant!=='string' || typeof claim.id!=='string' ||
    !Object.hasOwn(claim,'audit') ||
    Object.keys(claim).some(k=>!['tenant','id','action','audit','receipts'].includes(k)))
    return hold('Malformed claim')
  const row=replay(events).decisions.find(d=>d.tenant===claim.tenant && d.id===claim.id)
  if(!row)return hold('No matching dispatch')
  if(row.action!==claim.action)return hold('Worker action disagrees with the log')
  if((row.audit??null)!==claim.audit)return hold('Timing claim exceeds or contradicts the evidence')
  const rules=rulesFor(row)
  const ids=rules.map(rule=>index[rule]?.receiptId)
  if(ids.some(id=>!id) || new Set(ids).size!==ids.length || claim.receipts.length!==ids.length ||
     ids.some(id=>!claim.receipts.includes(id)))return hold('Wrong, missing or extra rule receipt')
  const sources=rules.map(rule=>({rule,receiptId:index[rule].receiptId,bundleSha256:index[rule].bundleSha256}))
  return {status:row.audit==='UNCERTAIN'?'REVIEW':'MATCH',decision:row,sources}
}
