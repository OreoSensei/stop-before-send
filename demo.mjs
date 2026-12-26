import { readFileSync } from 'node:fs'
import { replay } from './engine.mjs'
import { incident } from './fixture.mjs'

const input = process.argv[2] ? JSON.parse(readFileSync(process.argv[2],'utf8')) : incident
const result = replay(input)
if (process.argv[2]) console.log(JSON.stringify(result, null, 2))
else {
  console.log('STOP BEFORE SEND  /  local replay only')
  console.table(result.decisions.map(d => ({
    tick:d.at, job:d.id, decision:d.action, basis:d.reason.rule,
    audit:d.audit ?? '-', cause:d.evidence?.id ?? d.reason.id ?? '-'
  })))
  console.log('Handoffs:',result.handoffs.length,' Ignored redeliveries:',result.retries)
}
