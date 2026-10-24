import type { Crop } from './crop'
import { readOCRAsset, readOCRManifest, type OCRAssets } from './ocr-cache.ts'

/** Own the native worker so cancellation also interrupts model loading and WASM. */
export function createOCREngine(assetURL: (path: string) => string, progress: (status: string, value: number) => void) {
  const root = new URL(assetURL('web/ocr/paddle-worker.js'), location.href)
  // Extension assets have a stricter document CSP. Bootstrap in the host's
  // worker context, then import the same-origin bundled runtime and its WASM.
  const assetRoot = new URL('./', root).href
  const controller = new AbortController()
  let bootstrap: string | undefined
  let worker: Worker | undefined
  let workerReady: Promise<Worker> | undefined
  let assets: OCRAssets
  let disposed = false
  let loaded = false
  let pending: { resolve: (data: any) => void; reject: (error: Error) => void; timer: ReturnType<typeof setTimeout> } | undefined
  const stop = (error = new Error('OCR_CANCELLED')) => {
    if (disposed) return
    disposed = true
    controller.abort()
    worker?.terminate()
    if (bootstrap) URL.revokeObjectURL(bootstrap)
    if (pending) { clearTimeout(pending.timer); pending.reject(error); pending = undefined }
  }
  const onmessage = ({ data }: MessageEvent) => {
    if (disposed || !pending) return
    if (data.status === 'progress') {
      progress(String(data.data.status), Math.max(0, Math.min(1, Number(data.data.progress) || 0)))
      return
    }
    const job = pending
    clearTimeout(job.timer)
    pending = undefined
    if (data.status === 'reject') job.reject(new Error(String(data.data)))
    else job.resolve(data.data)
  }
  function ensureWorker() {
    return workerReady ??= (async () => {
      assets = await readOCRManifest(assetRoot, controller.signal)
      const script = await readOCRAsset(root.href, assets['paddle-worker.js'], controller.signal)
      controller.signal.throwIfAborted()
      bootstrap = URL.createObjectURL(new Blob([script], { type: 'text/javascript' }))
      try { worker = new Worker(bootstrap) }
      catch (error) { URL.revokeObjectURL(bootstrap); bootstrap = undefined; throw error }
      worker.onerror = () => stop(new Error('OCR_WORKER_FAILED'))
      worker.onmessageerror = () => stop(new Error('OCR_WORKER_FAILED'))
      worker.onmessage = onmessage
      return worker
    })()
  }
  function request(action: string, payload: object = {}): Promise<any> {
    if (disposed) return Promise.reject(new Error('OCR_CANCELLED'))
    if (pending) return Promise.reject(new Error('OCR_BUSY'))
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => stop(new Error('OCR_TIMEOUT')), 120000)
      const job = { resolve, reject, timer }
      pending = job
      void ensureWorker().then(ready => {
        if (!disposed && pending === job) ready.postMessage({ action, ...payload, ...(action === 'load' ? { assets } : {}) })
      }, error => {
        if (pending !== job) return
        clearTimeout(timer); pending = undefined; reject(error)
      })
    })
  }
  return {
    stop,
    async recognize(image: Blob, rectangle?: Crop): Promise<string> {
      if (!loaded) {
        await request('load', { root: assetRoot })
        loaded = true
      }
      const bytes = new Uint8Array(await image.arrayBuffer())
      const result = await request('recognize', { image: bytes, rectangle })
      return String(result.text || '').trim()
    },
  }
}
