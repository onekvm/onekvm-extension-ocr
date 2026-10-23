import assert from 'node:assert/strict'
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
const progress: unknown[] = []
const engine = createOCREngine(path => `/v/ocr/${path}`, (...value) => progress.push(value))
const worker = workers[0]!
const first = engine.recognize(new Blob(['pixels']), undefined)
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
workers[1]!.reply('reject', 'missing asset')
await rejected
next.stop()
console.log('worker cancellation and error handling: passed')
