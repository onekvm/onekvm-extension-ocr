import assert from 'node:assert/strict'
import { OCR_ASSETS } from '../web/src/ocr-cache.ts'
import { createOCREngine } from '../web/src/ocr-engine.ts'

const workers: FakeWorker[] = []
class FakeWorker {
  onmessage: any
  onerror: any
  onmessageerror: any
  terminated = false
  packets: any[] = []
  constructor() { workers.push(this) }
  postMessage(packet: any) { this.packets.push(packet) }
  terminate() { this.terminated = true }
  reply(status: string, data: any) {
    const packet = this.packets.at(-1)
    this.onmessage({ data: { ...packet, status, data } })
  }
}
Object.assign(globalThis, { Worker: FakeWorker, location: new URL('https://device.test/') })
const revoked: string[] = []
URL.revokeObjectURL = url => { revoked.push(url) }
const script='self.onmessage=()=>{}'
const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(script)))].map(n=>n.toString(16).padStart(2,'0')).join('')
globalThis.fetch=async input=>String(input).endsWith('assets.json')?new Response(JSON.stringify({version:1,assets:Object.fromEntries(OCR_ASSETS.map(path=>[path,hash]))})):new Response(script)
const ready=async()=>{for(let i=0;i<100;i++){if(workers.at(-1)?.packets.length)return;await new Promise(r=>setTimeout(r,1))}throw Error('Worker not ready')}
const progress: unknown[] = []
const engine = createOCREngine(path => `/v/ocr/${path}`, (...value) => progress.push(value))
const first = engine.recognize(new Blob(['pixels']), undefined)
await ready()
const worker=workers[0]!
assert.equal(worker.packets[0].action, 'load')
worker.reply('progress', { status: 'loading models', progress: 0.5 })
assert.deepEqual(progress[0], ['loading models', 0.5])
const cancelled = assert.rejects(first, /OCR_CANCELLED/)
engine.stop()
await cancelled
assert.equal(worker.terminated, true, 'cancel during model loading must terminate immediately')
engine.stop()
assert.equal(revoked.length, 1, 'cancel releases the bootstrap URL exactly once')

const next = createOCREngine(path => `/v/ocr/${path}`, () => {})
const failed = next.recognize(new Blob(), undefined)
const rejected = assert.rejects(failed, /missing asset/)
await new Promise(r=>setTimeout(r,20))
workers[1]!.reply('reject', 'missing asset')
await rejected
next.stop()
const pendingFetch=createOCREngine(path=>`/v/ocr/${path}`,()=>{})
const loading=pendingFetch.recognize(new Blob())
const aborted=assert.rejects(loading,/OCR_CANCELLED/)
pendingFetch.stop()
await aborted
await new Promise(r=>setTimeout(r,20))
assert.equal(workers.length,2,'cancel during cache/manifest loading must not create a worker')
console.log('worker cancellation, cached-asset bootstrap and error handling: passed')
