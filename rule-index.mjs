import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const read=name=>readFileSync(new URL('proof/'+name,import.meta.url))
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
const json=name=>JSON.parse(read(name))
const image='272fc71aed726f7feff9e2299bfe68b5740a5c14a7847f8ef54e2033bb3a85a7'
const root='sha256-2acc202ecab907e30f4dfbabdfb7f207592dce78475b0a4c2dbc47d4c9887d37'

// Trusted mapping from the original independently replayed release. The receipt
// binds a retrieved chunk to a query. The code separately tests rule relevance.
const saved=[
  [
    "K01",
    "delayed evidence",
    "0b3ddc41a7df279c9a4ad32010782cf57f3c64e58fd72325e832c302cf3bf634"
  ],
  [
    "K02",
    "reply suppression",
    "27ca78a4230ba4f6c29cd9695666a103ead0c2db0c972324512a0339050c7e0d"
  ],
  [
    "K03",
    "opt-out scope",
    "73c4658cdd6f2c469a72430039835650ad0df45d27a43021406521d71159c8f3"
  ],
  [
    "K04",
    "receipt and duplicate",
    "baff9f4788725d2604d464c286c003eeea22a5f5b941071bc8236e57b0e3d677"
  ],
  [
    "K05",
    "dispatch fence",
    "aa151006637cbdf87f4b1b8b589b790a00fbebda81d45c2094fe8128768da623"
  ]
]

export function loadIndex() {
  assert.equal(hash(read('skills.v5')),image)
  const pin=json('pin.json')
  assert.equal(pin.sha256,image)
  assert.equal(pin.stateRoot,root)
  assert.equal(pin.results.length,saved.length)
  return Object.fromEntries(saved.map(([id,phrase,digest],i)=>{
    const file=id+'.receipt.json'
    const bytes=read(file)
    assert.equal(hash(bytes),digest,'Unexpected receipt for '+id)
    const {receipt,pack}=JSON.parse(bytes)
    const checked=json(id+'.verify.json'), cite=json(id+'.cite.json')
    assert.deepEqual(pack,{byteSha256:image,stateRoot:root})
    assert.deepEqual(cite.pack,pack)
    assert.equal(cite.bundleSha256,'sha256-'+digest)
    assert.equal(cite.version,'knolo-verified-answer-v1')
    assert.equal(receipt.query,JSON.stringify(phrase))
    assert.deepEqual(pin.results[i],{id,phrase,file,stateRoot:root,receiptId:receipt.receiptId})
    assert.equal(checked.receiptId,receipt.receiptId)
    assert.equal(checked.integrity,'record-and-replay')
    assert.equal(checked.ok,true)
    assert.equal(checked.redactedCaller,true)
    assert.equal(checked.decision,'allow')
    assert.equal(checked.byteSha256,image)
    assert.equal(checked.stateRoot,root)
    return [id,{phrase,receiptId:receipt.receiptId,bundleSha256:cite.bundleSha256,
      objectId:receipt.returned[0].objectId}]
  }))
}
