export const OCR_ASSETS = [
  'paddle-worker.js', 'runtime/ort-wasm-simd-threaded.wasm',
  'models/ch_PP-OCRv4_det_infer.onnx', 'models/ch_PP-OCRv4_rec_infer.onnx', 'models/ppocr_keys_v1.txt',
] as const
export type OCRAssets = Record<typeof OCR_ASSETS[number], string>
const CACHE_NAME = 'onekvm-ocr-assets-v1'

async function cacheStore() {
  try { return await globalThis.caches?.open(CACHE_NAME) } catch { return undefined }
}
function cacheKey(url: string, hash: string) {
  const key = new URL(url)
  key.searchParams.set('onekvm_ocr_sha256', hash)
  return key.href
}
async function valid(bytes: ArrayBuffer, hash: string) {
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return [...new Uint8Array(digest)].map(n => n.toString(16).padStart(2, '0')).join('') === hash
}

/** Store only verified public OCR binaries, never captured images or credentials. */
export async function readOCRAsset(url: string, hash: string, signal?: AbortSignal): Promise<ArrayBuffer> {
  if (!/^[a-f0-9]{64}$/.test(hash)) throw new Error('OCR_ASSET_MANIFEST_INVALID')
  signal?.throwIfAborted()
  const cache = await cacheStore()
  const key = cacheKey(url, hash)
  try {
    const hit = await cache?.match(key)
    if (hit) {
      const bytes = await hit.arrayBuffer()
      if (await valid(bytes, hash)) { signal?.throwIfAborted(); return bytes }
      await cache?.delete(key)
    }
  } catch { signal?.throwIfAborted() }
  const response = await fetch(url, { cache: 'no-store', signal })
  if (!response.ok) throw new Error('OCR_ASSET_UNAVAILABLE')
  const bytes = await response.arrayBuffer()
  if (!await valid(bytes, hash)) throw new Error('OCR_ASSET_INTEGRITY')
  signal?.throwIfAborted()
  try { await cache?.put(key, new Response(bytes)) } catch { /* Quota/private-mode restrictions keep network loading usable. */ }
  return bytes
}

export async function readOCRManifest(root: string, signal?: AbortSignal): Promise<OCRAssets> {
  // Recheck the small authenticated manifest even when all binaries are cached.
  const response = await fetch(new URL('assets.json', root), { cache: 'no-store', signal })
  if (!response.ok) throw new Error('OCR_ASSET_MANIFEST_UNAVAILABLE')
  const manifest = await response.json()
  if (manifest.version !== 1 || OCR_ASSETS.some(path => !/^[a-f0-9]{64}$/.test(manifest.assets?.[path] || ''))) {
    throw new Error('OCR_ASSET_MANIFEST_INVALID')
  }
  const assets = Object.fromEntries(OCR_ASSETS.map(path => [path, manifest.assets[path]])) as OCRAssets
  const keep = new Set(OCR_ASSETS.map(path => cacheKey(new URL(path, root).href, assets[path])))
  const cache = await cacheStore()
  try {
    for (const key of await cache?.keys() || []) {
      const url = new URL(key.url)
      if (url.origin === new URL(root).origin && url.pathname.startsWith('/api/extension-pages/ocr/') && !keep.has(key.url)) await cache?.delete(key)
    }
  } catch { /* Eviction is best effort. */ }
  return assets
}
