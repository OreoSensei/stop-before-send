// Minimal in-memory DOM to check every interactive path without a browser.
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import test from 'node:test'
import assert from 'node:assert/strict'
const html=readFileSync(new URL('./explorer.html',import.meta.url),'utf8')
const code=html.split('<script>')[1].split('</script>')[0]
class Element {
  constructor(value='') { this.value=value; this.children=[]; this.dataset={};this.style={} }
  append(...nodes){this.children.push(...nodes)}
  replaceChildren(){this.children=[]}
}

test('offline explorer includes complete markup, portable code and no outbound assets',()=>{
  assert.match(html,/default-src 'none'/)
  assert.doesNotMatch(html,/(?:src|href)=["']https?:|fetch\(|XMLHttpRequest|WebSocket\(/)
  assert.equal(html.split('<script>').length,2)
  assert.equal(html.split('</script>').length,2)
  assert.match(code,/function replay\(/)
})

test('slider extremes, scope switch, evidence button and reset round-trip for 1,188 cases',()=>{
  const ids=[...html.matchAll(/ id="([^"]+)"/g)].map(m=>m[1])
  const store=Object.fromEntries(ids.map(k=>[k,new Element()]))
  assert.equal(Object.keys(store).length,ids.length)
  const document={getElementById:id=>store[id],createElement:()=>new Element()}
  Object.assign(store.lo,{value:'5'});store.hi.value='8';store.kind.value='optout';store.tick.value='6'
  runInNewContext(code,{document},{timeout:3000})
  assert.equal(store.decision.textContent,'Order uncertain')
  assert.equal(store.marks.children.length,13)
  let count=0
  for(let i=1;i<=11;i++)for(let j=i;j<=11;j++)for(let k=2;k<=10;k++)for(const kind of ['optout','reply']){
    store.lo.value=String(i);store.hi.value=String(j);store.tick.value=String(k);store.kind.value=kind
    store.kind.oninput()
    const expected=kind==='reply'||i>k?'No applicable stop in this log':j<=k?'Stop was already effective':'Order uncertain'
    assert.equal(store.decision.textContent,expected)
    assert.equal(store.rows.children.length,7)
    count++
  }
  assert.equal(count,1188)
  store.lo.value='9';store.hi.value='3';store.hi.oninput()
  assert.equal(store.lo.value,'3')
  store.lo.value='9';store.lo.oninput()
  assert.equal(store.hi.value,'9')
  store.reset.onclick()
  store.rows.children[1].children[4].children[4].onclick()
  assert.ok(store.rule.textContent.startsWith('K03'))
  store.reset.onclick()
  assert.equal(store.decision.textContent,'Order uncertain')
  assert.ok(store.rule.textContent.startsWith('K01'))
})
