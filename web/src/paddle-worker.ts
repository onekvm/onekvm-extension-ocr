/// <reference lib="webworker" />
import { env, InferenceSession, Tensor } from 'onnxruntime-web/wasm'
import cvModule from '@techstark/opencv-js'
import { decodeCTC, formatLines, type TextLine } from './text-detection'
import type { Crop } from './crop'
import { readOCRAsset, type OCRAssets } from './ocr-cache.ts'

// PP-OCRv4 ONNX models include normalization; their inputs are BGR in [0, 1].
let cv: typeof cvModule
let detection: InferenceSession
let recognition: InferenceSession
let dictionary: string[]
const scope = self as unknown as DedicatedWorkerGlobalScope
const report = (status: string, progress: number) => scope.postMessage({ status: 'progress', data: { status, progress } })

function input(canvas: OffscreenCanvas) {
  const { width, height } = canvas
  const rgba = canvas.getContext('2d')!.getImageData(0, 0, width, height).data
  const size = width * height
  const data = new Float32Array(size * 3)
  for (let i = 0; i < size; i++) {
    data[i] = rgba[i * 4 + 2]! / 255
    data[i + size] = rgba[i * 4 + 1]! / 255
    data[i + size * 2] = rgba[i * 4]! / 255
  }
  return new Tensor('float32', data, [1, 3, height, width])
}
function corners(rect: { center: { x: number; y: number }; size: { width: number; height: number }; angle: number }, expand = 0) {
  const a = rect.angle * Math.PI / 180, c = Math.cos(a), s = Math.sin(a)
  const w = rect.size.width / 2 + expand, h = rect.size.height / 2 + expand
  const points = [[-w,-h],[w,-h],[w,h],[-w,h]].map(([x,y]) => [rect.center.x + x! * c - y! * s, rect.center.y + x! * s + y! * c])
  const sorted = points.sort((a,b) => a[0]! - b[0]!)
  const left = sorted.slice(0,2).sort((a,b) => a[1]! - b[1]!)
  const right = sorted.slice(2).sort((a,b) => a[1]! - b[1]!)
  return [left[0]!,right[0]!,right[1]!,left[1]!]
}
function boxScore(data: Float32Array, width: number, height: number, points: number[][]) {
  const minX = Math.max(0, Math.floor(Math.min(...points.map(p=>p[0]!))))
  const maxX = Math.min(width-1, Math.ceil(Math.max(...points.map(p=>p[0]!))))
  const minY = Math.max(0, Math.floor(Math.min(...points.map(p=>p[1]!))))
  const maxY = Math.min(height-1, Math.ceil(Math.max(...points.map(p=>p[1]!))))
  let sum=0, count=0
  for (let y=minY;y<=maxY;y++) for(let x=minX;x<=maxX;x++) {
    let positive=false, negative=false
    for(let i=0;i<4;i++) {
      const a=points[i]!,b=points[(i+1)%4]!
      const cross=(b[0]!-a[0]!)*(y-a[1]!)-(b[1]!-a[1]!)*(x-a[0]!)
      if(cross>0) positive=true
      if(cross<0) negative=true
    }
    if(positive && negative) continue
    sum+=data[y*width+x]!;count++
  }
  return count ? sum/count : 0
}
async function detect(canvas: OffscreenCanvas): Promise<TextLine[]> {
  const outputs = await detection.run({ [detection.inputNames[0]!]: input(canvas) })
  const output = outputs[detection.outputNames[0]!]!
  const width = output.dims[3]!, height = output.dims[2]!
  const scores = output.data as Float32Array
  const binary = cv.matFromArray(height,width,cv.CV_8UC1,Uint8Array.from(scores, n=>n>=0.3?255:0))
  const contours = new cv.MatVector(), hierarchy = new cv.Mat()
  const source = cv.matFromImageData(canvas.getContext('2d')!.getImageData(0,0,canvas.width,canvas.height))
  const lines: TextLine[]=[]
  try {
    cv.findContours(binary,contours,hierarchy,cv.RETR_LIST,cv.CHAIN_APPROX_SIMPLE)
    for(let i=0;i<contours.size();i++) {
      const contour=contours.get(i)
      const rect=cv.minAreaRect(contour)
      contour.delete()
      const {width:w,height:h}=rect.size
      if(Math.min(w,h)<3 || boxScore(scores,width,height,corners(rect))<0.6) continue
      const expand=w*h*1.5/(2*(w+h))
      const points=corners(rect,expand)
      const cropWidth=Math.max(1,Math.round(Math.hypot(points[1]![0]!-points[0]![0]!,points[1]![1]!-points[0]![1]!)))
      const cropHeight=Math.max(1,Math.round(Math.hypot(points[3]![0]!-points[0]![0]!,points[3]![1]!-points[0]![1]!)))
      const from=cv.matFromArray(4,1,cv.CV_32FC2,points.flat())
      const to=cv.matFromArray(4,1,cv.CV_32FC2,[0,0,cropWidth,0,cropWidth,cropHeight,0,cropHeight])
      const transform=cv.getPerspectiveTransform(from,to), crop=new cv.Mat(), rotated=new cv.Mat()
      try {
        cv.warpPerspective(source,crop,transform,new cv.Size(cropWidth,cropHeight),cv.INTER_CUBIC,cv.BORDER_REPLICATE)
        let pixels=crop
        if(cropHeight/cropWidth>=1.5) { cv.rotate(crop,rotated,cv.ROTATE_90_COUNTERCLOCKWISE);pixels=rotated }
        const original=new OffscreenCanvas(pixels.cols,pixels.rows)
        original.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(pixels.data),pixels.cols,pixels.rows),0,0)
        const resized=new OffscreenCanvas(Math.max(1,Math.round(pixels.cols/pixels.rows*48)),48)
        resized.getContext('2d')!.drawImage(original,0,0,resized.width,48)
        const results=await recognition.run({[recognition.inputNames[0]!]:input(resized)})
        const tensor=results[recognition.outputNames[0]!]!
        const decoded=decodeCTC(tensor.data as Float32Array,tensor.dims[2]!,dictionary)
        if(decoded.text && decoded.confidence>=0.75) lines.push({...decoded,left:Math.min(...points.map(p=>p[0]!)),top:Math.min(...points.map(p=>p[1]!)),height:Math.min(cropHeight,cropWidth)})
      } finally { from.delete();to.delete();transform.delete();crop.delete();rotated.delete() }
      report('recognizing text',(i+1)/contours.size())
    }
    return lines
  } finally { binary.delete();contours.delete();hierarchy.delete();source.delete() }
}

scope.onmessage=async ({data:message}: MessageEvent<{ action: string; root?: string; assets?: OCRAssets; image?: Uint8Array; rectangle?: Crop }>)=>{
  try {
    if(message.action==='load') {
      const root=message.root!
      const assets=message.assets!
      const read=(path: keyof OCRAssets)=>readOCRAsset(new URL(path,root).href,assets[path])
      report('loading models',0)
      // Emscripten resolves import.meta.url; keep its small JS module at an HTTP
      // URL and supply the large WASM binary directly from the verified cache.
      env.wasm.wasmPaths=root+'runtime/'
      env.wasm.wasmBinary=await read('runtime/ort-wasm-simd-threaded.wasm')
      env.wasm.numThreads=1
      // Classic worker + bundled OpenCV; all inference stays off the UI thread.
      await new Promise<void>(resolve=>(cvModule as any).then((value: typeof cvModule)=>{ cv=value; resolve() }))
      detection=await InferenceSession.create(await read('models/ch_PP-OCRv4_det_infer.onnx'),{executionProviders:['wasm']})
      report('loading models',0.5)
      recognition=await InferenceSession.create(await read('models/ch_PP-OCRv4_rec_infer.onnx'),{executionProviders:['wasm']})
      dictionary=[...new TextDecoder().decode(await read('models/ppocr_keys_v1.txt')).split('\n'),' ']
      scope.postMessage({status:'resolve',data:null})
    } else if(message.action==='recognize') {
      const bitmap=await createImageBitmap(new Blob([message.image! as Uint8Array<ArrayBuffer>]))
      try {
        const rect=message.rectangle || {left:0,top:0,width:bitmap.width,height:bitmap.height}
        const canvas=new OffscreenCanvas(Math.max(32,Math.ceil(rect.width/32)*32),Math.max(32,Math.ceil(rect.height/32)*32))
        canvas.getContext('2d')!.drawImage(bitmap,rect.left,rect.top,rect.width,rect.height,0,0,canvas.width,canvas.height)
        report('recognizing text',0)
        const lines=await detect(canvas)
        scope.postMessage({status:'resolve',data:{text:formatLines(lines)}})
      } finally { bitmap.close() }
    } else throw new Error('OCR_UNKNOWN_ACTION')
  } catch(error) { scope.postMessage({status:'reject',data:String(error)}) }
}
