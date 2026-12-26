// Real Knolo workflow only. There is no substitute result when tools are absent.
import { spawn, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createInterface } from 'node:readline'
import { existsSync, mkdirSync, readFileSync, writeFileSync, mkdtempSync, copyFileSync,
  readdirSync, renameSync, lstatSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const root=dirname(fileURLToPath(import.meta.url))
const json=p=>JSON.parse(readFileSync(p,'utf8'))
const manifest=json(join(root,'package.json'))
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const hash=p=>sha(readFileSync(p))
const saved=join(root,'proof')
const fresh=process.argv.includes('--fresh')
const queries=[
  ['K01','delayed evidence'],
  ['K02','reply suppression'],
  ['K03','opt-out scope'],
  ['K04','receipt and duplicate'],
  ['K05','dispatch fence']
]
function binary(pkg,name) {
  const dir=join(root,'node_modules','@knolo',pkg)
  const path=join(dir,'package.json')
  if(!existsSync(path))throw Error('Missing @knolo/'+pkg+'. Install the pinned packages as described in README.md.')
  const metadata=json(path)
  assert.equal(metadata.name,'@knolo/'+pkg)
  assert.equal(metadata.version,manifest.devDependencies[metadata.name])
  const entry=typeof metadata.bin==='string'?metadata.bin:metadata.bin[name]
  const executable=resolve(dir,entry)
  assert.ok(executable.startsWith(dir+'/') || executable.startsWith(dir+'\\'))
  return executable
}

async function withMcp(executable,config,options,run) {
  const child=spawn(process.execPath,[executable,'--config',config],{...options,stdio:['pipe','pipe','inherit']})
  const incoming=createInterface({input:child.stdout})
  const pending=new Map()
  let seq=0
  function fail(error) {
    for (const p of pending.values())p.reject(error)
    pending.clear()
  }
  child.on('error',fail)
  child.stdin.on('error',fail)
  child.on('exit',code=>fail(Error('MCP exited '+code)))
  incoming.on('line',line=>{
    try{
      const response=JSON.parse(line)
      const p=pending.get(response.id)
      if(!p)return
      pending.delete(response.id)
      if(response.error||response.result?.isError)p.reject(Error('MCP refused request '+response.id))
      else p.resolve(response.result)
    } catch(e){ fail(e) }
  })
  const send=m=>child.stdin.write(JSON.stringify({jsonrpc:'2.0',...m})+'\n')
  function request(method,params={}) {
    const id=++seq
    let timer
    return new Promise((resolve,reject)=>{
      timer=setTimeout(()=>reject(Error('MCP timeout '+method)),15000)
      pending.set(id,{resolve,reject})
      send({id,method,params})
    }).finally(()=>{clearTimeout(timer);pending.delete(id)})
  }
  try {
    await request('initialize',{protocolVersion:'2024-11-05',capabilities:{},clientInfo:{name:'stop-before-send',version:'1.0.0'}})
    send({method:'notifications/initialized'})
    const {tools}=await request('tools/list')
    const search=tools.find(t=>t.name==='knolo_search')
    assert.ok(search,'No search tool exposed')
    const configData=json(config)
    await run(async phrase=>{
      const props=search.inputSchema.properties
      const args={}
      if(props.query)args.query='"'+phrase+'"'
      else if(props.text)args.text='"'+phrase+'"'
      else throw Error('Unrecognized search schema '+JSON.stringify(search.inputSchema))
      for (const k of search.inputSchema.required??[]){
        if(k in args)continue
        if(k==='mountId')args[k]=configData.mounts?.[0]?.id ?? 'skills'
        else if(k==='scope')args[k]='skills'
        else if(k==='limit')args[k]=3
        else throw Error('Unknown required field '+k)
      }
      const data=await request('tools/call',{name:search.name,arguments:args})
      return JSON.stringify(data)
    })
  } finally {
    incoming.close()
    child.stdin.end()
    if(child.exitCode===null)child.kill()
  }
}

async function build() {
  if(!fresh && existsSync(saved))throw Error('Keep any previous evidence intact. Rebuild in a new clean copy.')
  const cli=binary('cli','knolo'), box=binary('box','knolo-box'), mcp=binary('mcp','knolo-mcp')
  const tmp=join(root,'.work')
  mkdirSync(tmp,{recursive:true})
  const job=mkdtempSync(join(tmp,'run-'))
  const home=join(job,'home'), grok=join(home,'.grok')
  const output=join(home,'.knolo','box')
  const env={HOME:home,USERPROFILE:home,GROK_HOME:grok}
  for(const name of ['PATH','SystemRoot','TEMP','TMP','TMPDIR','LANG'])
    if(process.env[name])env[name]=process.env[name]
  const options={cwd:job,env}
  function call(binary,...args){
    const run=spawnSync(process.execPath,[binary,...args],{...options,encoding:'utf8',timeout:60000})
    if(run.error)throw run.error
    if(run.status!==0)throw Error(run.stderr || run.stdout || 'Knolo command failed')
    return run.stdout
  }
  const notes=join(root,'knowledge')
  const sources=readdirSync(notes).sort()
  assert.equal(sources.length,queries.length)
  for(const [i,name] of sources.entries()) {
    const id=queries[i][0], input=join(notes,name)
    assert.ok(lstatSync(input).isFile())
    assert.ok(readFileSync(input,'utf8').startsWith('# '+id+' |'))
    const dst=join(grok,'skills',id)
    mkdirSync(dst,{recursive:true})
    copyFileSync(input,join(dst,'SKILL.md'))
  }
  call(box,'build')
  const image=join(output,'skills.v5'), config=join(output,'knolo-mcp.json')
  assert.deepEqual(readdirSync(output).filter(n=>n.endsWith('.v5')),['skills.v5'])
  const digest=hash(image), pending=join(job,'verified')
  mkdirSync(pending)
  const results=[]
  const write=(name,data)=>writeFileSync(join(pending,name),JSON.stringify(data,null,2)+'\n')
  await withMcp(mcp,config,options,async search=>{
    for(const [id,phrase] of queries) {
      const hit=await search(phrase)
      assert.ok(hit.includes(id) && hit.toLowerCase().includes(phrase),'Search missed '+id)
      const ids=[...new Set(hit.match(/qr_[a-f0-9]{24}/g))]
      assert.equal(ids.length,1,'Missing or ambiguous query receipt')
      const file=id+'.receipt.json'
      const receipt=join(pending,file)
      call(cli,'receipt','export',ids[0],'--config',config,'--policy',join(output,'policy.json'),'--redact','--out',receipt)
      const checked=JSON.parse(call(cli,'receipt','verify',receipt,'--pack',image))
      const citation=JSON.parse(call(cli,'receipt','cite',receipt,'--pack',image))
      assert.equal(checked.ok,true)
      assert.equal(checked.integrity,'record-and-replay')
      assert.equal(checked.redactedCaller,true)
      assert.equal(checked.decision,'allow')
      assert.equal(checked.receiptId,ids[0])
      assert.equal(checked.byteSha256,digest)
      assert.match(checked.stateRoot,/^sha256-[a-f0-9]{64}$/)
      assert.equal(citation.pack.byteSha256,digest)
      assert.equal(citation.pack.stateRoot,checked.stateRoot)
      assert.equal(citation.bundleSha256,'sha256-'+hash(receipt))
      write(id+'.verify.json',checked)
      write(id+'.cite.json',citation)
      results.push({id,phrase,file,stateRoot:checked.stateRoot,receiptId:ids[0]})
    }
  })
  assert.equal(new Set(results.map(r=>r.stateRoot)).size,1)
  assert.equal(new Set(results.map(r=>r.receiptId)).size,queries.length)
  copyFileSync(image,join(pending,'skills.v5'))
  copyFileSync(join(output,'policy.json'),join(pending,'policy.json'))
  write('pin.json',{sha256:digest,stateRoot:results[0].stateRoot,results,
    sources:sources.map(name=>({name,sha256:hash(join(notes,name))}))})
  for(const name of readdirSync(pending)){
    const bytes=readFileSync(join(pending,name))
    const text=bytes.toString('utf8').replaceAll('\\\\','\\')
    if(text.includes(root)||text.includes(home)||/([A-Za-z]:[\\/]Users[\\/]|\/(Users|home)\/)/i.test(text))
      throw Error('Local path detected in '+name+'. Keep the output private.')
  }
  if(!fresh){
    renameSync(pending,saved)
    console.log('Verified five rule queries. See proof/pin.json.')
    return
  }
  const pin=json(join(saved,'pin.json'))
  assert.equal(digest,pin.sha256,'Rebuilt bytes differ from the published image')
  assert.equal(hash(join(saved,'skills.v5')),pin.sha256)
  for(const {file,id} of results){
    const original=json(join(saved,file)).receipt
    const rebuilt=json(join(pending,file)).receipt
    for(const key of ['query','stateRoot','returned','queryResult'])
      assert.deepEqual(rebuilt[key],original[key],id+' changed '+key)
    console.log(id,'matched the saved query, plan, object and result.')
  }
  console.log('Rebuilt byte-identical image and verified all five fresh MCP lookups.')
}

build().catch(e=>{console.error(e.message);process.exitCode=1})
