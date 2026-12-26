// Replay the original evidence with the official CLI. Never rewrite a saved bundle.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(fileURLToPath(import.meta.url))
const proof = join(root, 'proof')
const image = join(proof, 'skills.v5')
const cli = join(root, 'node_modules', '@knolo', 'cli')
const json = path => JSON.parse(readFileSync(path, 'utf8'))
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const receipt = id => join(proof, id + '.receipt.json')

function run(command, id, pack) {
  const args = [join(cli, 'bin', 'knolo.mjs'), 'receipt', command, receipt(id), '--pack', pack]
  const result = spawnSync(process.execPath, args, {
    cwd: root, encoding: 'utf8', timeout: 60000, windowsHide: true, shell: false
  })
  if (result.error) throw result.error
  assert.equal(result.signal, null, 'CLI interrupted')
  return result
}

function verify() {
  const pkg = json(join(cli, 'package.json'))
  assert.equal(pkg.name, '@knolo/cli')
  assert.equal(pkg.version, '6.2.11')
  const bytes = readFileSync(image)
  const pin = json(join(proof, 'pin.json'))
  assert.equal(sha(bytes), pin.sha256)
  for (const id of ['K01', 'K02', 'K03', 'K04', 'K05']) {
    const bundle = json(receipt(id))
    assert.deepEqual(bundle.pack, {byteSha256: pin.sha256, stateRoot: pin.stateRoot})
    for (const command of ['verify', 'cite']) {
      const result = run(command, id, image)
      assert.equal(result.status, 0, id + ' ' + command + ': ' + (result.stderr || result.stdout))
      const actual = JSON.parse(result.stdout)
      assert.deepEqual(actual, json(join(proof, id + '.' + command + '.json')))
      if (command === 'verify') {
        assert.equal(actual.ok, true)
        assert.equal(actual.receiptId, bundle.receipt.receiptId)
        assert.equal(actual.integrity, 'record-and-replay')
      } else {
        assert.equal(actual.bundleSha256, 'sha256-' + sha(readFileSync(receipt(id))))
      }
    }
    console.log(id, 'verify and cite match', bundle.receipt.receiptId)
  }

  const scratch = mkdtempSync(join(tmpdir(), 'stop-before-send-'))
  const changed = join(scratch, 'changed.v5')
  try {
    bytes[Math.floor(bytes.length / 2)] ^= 1
    writeFileSync(changed, bytes, {flag: 'wx'})
    assert.notEqual(sha(readFileSync(changed)), pin.sha256)
    const result = run('verify', 'K01', changed)
    assert.ok(result.status > 0, 'Expected a nonzero CLI exit for the changed image')
    const message = result.stderr + '\n' + result.stdout
    const expected = 'Receipt bundle pack byte digest mismatch.'
    assert.ok(message.includes(expected), 'CLI did not report the expected digest mismatch: ' + message)
    console.log('K01 rejected the one-byte change:', expected)
  } finally {
    rmSync(scratch, {recursive: true, force: true})
  }
}

try { verify() } catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
