import {readFileSync, readdirSync, writeFileSync} from 'node:fs'
import {loadIndex} from './rule-index.mjs'
import {fileURLToPath} from 'node:url'
import {dirname, join} from 'node:path'
const root=dirname(fileURLToPath(import.meta.url))
const text=file=>readFileSync(join(root,file),'utf8')
const notes=Object.fromEntries(readdirSync(join(root,'knowledge')).sort().map(file=>{
  const note=text('knowledge/'+file)
  return [note.slice(2,5),note]
}))
const local=text('engine.mjs').replace('export function replay','function replay')+
  '\n'+text('fixture.mjs').replaceAll('export ','')+
  '\n'+text('decision.mjs').replace(/^import .+$/gm,'').replaceAll('export ','')+
  '\nconst receipts='+JSON.stringify(loadIndex())+
  '\nconst notes='+JSON.stringify(notes)+'\n'+text('ui.js')
if (local.toLowerCase().includes('</script')) throw Error('Script delimiter in source')
const rendered=text('explorer.template').replace('<!--DEMO-->',()=>'<script>\n'+local+'\n</script>')
if(process.argv.includes('--check')){
  if(text('explorer.html')!==rendered)throw Error('Run node explorer.mjs to refresh explorer.html')
} else writeFileSync(join(root,'explorer.html'),rendered)
