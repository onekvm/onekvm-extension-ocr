import { copyFile, mkdir, writeFile, readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { build } from 'esbuild'

const root = new URL('../', import.meta.url)
const copy = async (source, target) => {
  const destination = new URL(`web/dist/${target}`, root)
  await mkdir(new URL('.', destination), { recursive: true })
  await copyFile(new URL(source, root), destination)
}
await build({
  entryPoints: [new URL('web/src/paddle-worker.ts', root).pathname],
  outfile: new URL('web/dist/ocr/paddle-worker.js', root).pathname,
  bundle: true, minify: true, format: 'iife', platform: 'browser',
  external: ['fs', 'path', 'crypto'],
})
for (const name of ['ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm']) {
  await copy(`node_modules/onnxruntime-web/dist/${name}`, `ocr/runtime/${name}`)
}
for (const name of ['ch_PP-OCRv4_det_infer.onnx', 'ch_PP-OCRv4_rec_infer.onnx', 'ppocr_keys_v1.txt']) {
  await copy(`node_modules/@gutenye/ocr-models/assets/${name}`, `ocr/models/${name}`)
}
const assets={}
for(const name of ['paddle-worker.js','runtime/ort-wasm-simd-threaded.wasm','models/ch_PP-OCRv4_det_infer.onnx','models/ch_PP-OCRv4_rec_infer.onnx','models/ppocr_keys_v1.txt']) {
  assets[name]=createHash('sha256').update(await readFile(new URL('web/dist/ocr/'+name,root))).digest('hex')
}
await writeFile(new URL('web/dist/ocr/assets.json',root),JSON.stringify({version:1,assets})+'\n')
await copy('licenses/onnxruntime-MIT.txt', 'licenses/onnxruntime-web.txt')
await copy('node_modules/@techstark/opencv-js/LICENSE', 'licenses/opencv.txt')
await copy('LICENSE', 'licenses/onekvm-ocr.txt')
await copy('THIRD_PARTY_NOTICES.md', 'licenses/THIRD_PARTY_NOTICES.md')
// Model and OpenCV distributions use the Apache-2.0 license.
await copy('licenses/Apache-2.0.txt', 'licenses/Apache-2.0.txt')
