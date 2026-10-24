import assert from 'node:assert/strict'
import { readOCRAsset, readOCRManifest, OCR_ASSETS } from '../web/src/ocr-cache.ts'

const store = new Map<string, Response>()
const cache = {
  match: async (key: string) => store.get(key)?.clone(),
  put: async (key: string, response: Response) => { store.set(key, response.clone()) },
  delete: async (key: string | Request) => store.delete(typeof key === 'string' ? key : key.url),
  keys: async () => [...store.keys()].map(key => new Request(key)),
}
Object.assign(globalThis, { caches: { open: async () => cache } })
const digest = async (text: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map(n => n.toString(16).padStart(2, '0')).join('')
const originalFetch = globalThis.fetch
const root='https://device.test/api/extension-pages/ocr/0.1.0/web/ocr/'
const path=root+'paddle-worker.js'
const hash=await digest('model-v1'),nextHash=await digest('model-v2')
let requests=0,body='model-v1'
globalThis.fetch=async () => { requests++;return new Response(body,{headers:{'Cache-Control':'no-store'}}) }
assert.equal(new TextDecoder().decode(await readOCRAsset(path,hash)),'model-v1')
assert.equal(new TextDecoder().decode(await readOCRAsset(path,hash)),'model-v1')
assert.equal(requests,1,'Cache Storage must reuse bytes even when HTTP responses say no-store')
for(const key of store.keys())store.set(key,new Response('corrupt'))
await readOCRAsset(path,hash)
assert.equal(requests,2,'corrupt cache entries are refetched')
body='model-v2'
await readOCRAsset(path,nextHash)
assert.equal(requests,3,'changed content hash cannot reuse old bytes')
assert.equal(store.size,2)
await assert.rejects(readOCRAsset(path+'bad',hash),/OCR_ASSET_INTEGRITY/)
assert.equal(store.size,2,'integrity failures never enter the cache')
Object.assign(globalThis,{caches:{open:async()=>{throw new Error('Quota exceeded')}}})
await readOCRAsset(path,nextHash)
assert.equal(requests,5,'restricted cache falls back to the network')
Object.assign(globalThis,{caches:{open:async()=>cache}})
globalThis.fetch=async()=>new Response(JSON.stringify({version:1,assets:Object.fromEntries(OCR_ASSETS.map(path=>[path,nextHash]))}))
await readOCRManifest(root)
assert.equal(store.size,1,'new manifest evicts old hashes')
const controller=new AbortController();controller.abort()
await assert.rejects(readOCRAsset(path,nextHash,controller.signal),{name:'AbortError'})
globalThis.fetch=originalFetch
console.log('verified OCR cache, invalidation, corruption, quota fallback and cancellation: passed')
