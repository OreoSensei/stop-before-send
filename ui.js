const $=id=>document.getElementById(id)
const statusLabels={UNCERTAIN:'Order uncertain',LATE_STOP:'Stop was already effective',NO_STOP_IN_LOG:'No applicable stop in this log'}
const decisionLabels={WOULD_SEND:'Would send',SUPPRESS:'Suppress',DUPLICATE:'Already sent'}
function explain(id){
  const [title,...lines]=notes[id].trim().split('\n')
  const ref=receipts[id]
  $('refQuery').textContent='“'+ref.phrase+'”'
  $('refId').textContent=ref.receiptId
  $('refHash').textContent=ref.bundleSha256
  $('rule').textContent=title.replace('# ','')
  $('note').textContent=lines.join('\n').trim()
}
function draw(changed){
  if(+$('lo').value> +$('hi').value) {
    if(changed==='hi')$('lo').value=$('hi').value
    else $('hi').value=$('lo').value
  }
  const lo=+$('lo').value,hi=+$('hi').value,tick=+$('tick').value
  for(const k of ['lo','hi','tick'])$(k+'Value').textContent=$(k).value
  const log=incident.map(e=>e.id==='stop1'?{...e,lo,hi,type:$('kind').value}:e.id==='b1'?{...e,at:tick,lo:tick,hi:tick}:e)
  log.sort((a,b)=>a.at-b.at)
  const result=replay(log)
  const row=result.decisions.find(d=>d.id==='b1')
  $('point').style.left=tick/12*100+'%'
  $('point').dataset.label='B sends at '+tick
  $('band').style.left=lo/12*100+'%'
  $('band').style.width=(hi-lo)/12*100+'%'
  $('band').dataset.label='Stop '+lo+(lo===hi?'':'–'+hi)
  $('decision').textContent=statusLabels[row.audit]
  $('why').textContent=$('kind').value==='reply'?
    'The reply belongs to A. Its timing cannot suppress a different campaign.':
    hi<=tick?'The entire stop interval ends at or before dispatch. The worker learned of it only at tick 11.':
    lo>tick?'Even the earliest possible stop is after dispatch. No earlier stop applies to campaign B.':
    'The stop could have happened on either side of dispatch. Review the clock evidence before assigning responsibility.'
  const w=witnesses(lo,hi,tick)
  $('witness').textContent=$('kind').value==='reply' ?
    'Scope decides this case. A stop limited to A cannot block B.' :
    w.byDispatch!==null && w.afterDispatch!==null ?
    'Two histories fit the same evidence. At tick '+w.byDispatch+' the stop is effective by dispatch. At tick '+w.afterDispatch+' it comes too late.' :
    'Only one ordering fits the evidence. A stop at tick '+(w.byDispatch??w.afterDispatch)+' is one example.'
  $('rows').replaceChildren()
  for(const d of result.decisions){
    const tr=document.createElement('tr')
    if(d.id==='b1')tr.className='chosen'
    for(const val of [d.at,d.id,decisionLabels[d.action],statusLabels[d.audit]??'No dispatch']){
      const td=document.createElement('td')
      td.textContent=String(val)
      tr.append(td)
    }
    const td=document.createElement('td')
    for(const id of rulesFor(d)) {
      const b=document.createElement('button')
      b.textContent=id
      b.onclick=()=>explain(id)
      td.append(b,' ')
    }
    tr.append(td)
    $('rows').append(tr)
  }
}
function compareArrivals(){
  const at=+$('arrival').value
  const events=paired(at,$('tie').value==='stop')
  const row=replay(events).decisions[0]
  $('arrivalValue').textContent=String(at)
  $('tie').disabled=at!==6
  const suppressed=row.action==='SUPPRESS'
  $('worker').textContent=decisionLabels[row.action]
  $('detail').textContent=at===6?
    (suppressed?'The stop was recorded first on the same tick.':'The job was first on the same tick. The stop only appears in the audit.'):
    (suppressed?'The worker already knows about the opt-out.':'The worker learns of the opt-out '+(at-6)+' ticks after dispatch. The stop was effective at tick 5.')
  const ids=rulesFor(row)
  const claim={tenant:row.tenant,id:row.id,action:row.action,audit:row.audit??null,
    receipts:ids.map(rule=>receipts[rule==='K03'?$('basis').value:rule].receiptId)}
  const response=reviewClaim(events,claim,receipts)
  $('gate').textContent=response.status
  $('gate').className='pill'+(response.status==='HOLD'?' warn':'')
  $('gateReason').textContent=response.status==='HOLD'?
    'K02 is a genuine receipt for a campaign reply. It cannot explain an opt-out across campaigns. Select K03 to recover.':
    'The action, timing and saved rule receipts agree. '+ids.join(' · ')
}
for(const field of ['arrival','tie','basis'])$(field).oninput=compareArrivals
function preset(value,first){
  $('arrival').value=value
  $('tie').value=first
  compareArrivals()
}
$('early').onclick=()=>preset('5','stop')
$('late').onclick=()=>preset('11','stop')
$('same').onclick=()=>preset('6','stop')
compareArrivals()
for(let i=0;i<=12;i++){
  const el=document.createElement('small')
  el.textContent=String(i)
  $('marks').append(el)
}
for(const field of ['lo','hi','tick','kind'])$(field).oninput=()=>draw(field)
$('reset').onclick=()=>{
  $('basis').value='K03';preset('11','stop')
  $('lo').value='5';$('hi').value='8';$('tick').value='6';$('kind').value='optout'
  draw()
  explain('K01')
}
draw()
explain('K01')
