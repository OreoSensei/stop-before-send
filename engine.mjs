// Pure local audit of one consent epoch. Array order is durable ingest order.

const key = (...fields) => JSON.stringify(fields)
const stop = e => e.type === 'reply' || e.type === 'optout'
const types = ['read', 'delivered', 'mirror', 'reply', 'optout', 'dispatch']
const scope = e => key(e.tenant, e.contact, e.campaign)
const clock = n => Number.isSafeInteger(n) && n >= 0
const token = v => typeof v === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(v)

function check(e, previous) {
  if (!e || !types.includes(e.type) || ![e.tenant, e.contact, e.campaign, e.id].every(token))
    throw Error('Unknown event or missing identifier')
  if (![e.lo, e.hi, e.at].every(clock) || e.lo > e.hi || e.hi > e.at || e.at < previous)
    throw Error('Invalid interval or out-of-order ingest')
  if (e.type === 'dispatch' && (e.lo !== e.at || !token(e.step)))
    throw Error('Dispatch requires an exact local time and step')
  if (Object.keys(e).some(k => !['tenant','contact','campaign','type','id','at','lo','hi',
    ...(e.type === 'dispatch' ? ['step'] : [])].includes(k))) throw Error('Unexpected field')
}

function applies(fact, job) {
  return fact.tenant === job.tenant && fact.contact === job.contact &&
    (fact.type === 'optout' || scope(fact) === scope(job))
}

function evidence(facts) {
  const winner = facts.find(e => e.type === 'optout') ?? facts[0]
  return winner && {id: winner.id, rule: winner.type === 'optout' ? 'K03' : 'K02'}
}

export function replay(events) {
  if (!Array.isArray(events)) throw Error('Expected an array')
  let previous = 0, retries = 0
  const ids = new Map(), sent = new Set(), handoffs = new Map(), facts = [], attempts = []
  for (const e of events) {
    check(e, previous)
    previous = e.at
    const id = key(e.tenant, e.id)
    const payload = key(e.contact, e.campaign, e.type, e.lo, e.hi, e.step)
    if (ids.has(id)) {
      if (ids.get(id) !== payload) throw Error('Conflicting event ID ' + e.id)
      retries++
      continue
    }
    ids.set(id, payload)
    if (stop(e)) {
      facts.push(e)
      if (e.type === 'reply' && !handoffs.has(scope(e))) handoffs.set(scope(e), e.id)
    }
    if (e.type !== 'dispatch') continue
    const job = key(e.tenant, e.contact, e.campaign, e.step)
    const blocked = evidence(facts.filter(f => applies(f, e)))
    const action = blocked ? 'SUPPRESS' : sent.has(job) ? 'DUPLICATE' : 'WOULD_SEND'
    if (action === 'WOULD_SEND') sent.add(job)
    attempts.push({event: e, action, reason: blocked ?? {rule: action === 'DUPLICATE' ? 'K04' : 'K05'}})
  }
  const decisions = attempts.map(({event, action, reason}) => {
    const out = {tenant:event.tenant, id:event.id, at:event.at, action, reason}
    if (action !== 'WOULD_SEND') return out
    const relevant = facts.filter(f => applies(f, event) && f.lo <= event.at)
    const definite = evidence(relevant.filter(f => f.hi <= event.at))
    const possible = evidence(relevant)
    return {...out, audit: definite ? 'LATE_STOP' : possible ? 'UNCERTAIN' : 'NO_STOP_IN_LOG',
      ...(possible ? {timingRule:'K01', evidence: definite ?? possible} : {})}
  })
  return {decisions, retries, handoffs: [...handoffs.keys()].map(s => {
    const [tenant, contact, campaign] = JSON.parse(s)
    return {tenant, contact, campaign, trigger:handoffs.get(s)}
  })}
}
