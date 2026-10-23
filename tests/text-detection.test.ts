import assert from 'node:assert/strict'
import { decodeCTC, formatLines } from '../web/src/text-detection.ts'

const output = Float32Array.from([
  0.01,0.97,0.02, // A
  0.01,0.96,0.03, // duplicate
  0.99,0.01,0,    // blank separates repeated characters
  0.01,0.98,0.01, // A
  0.01,0.01,0.98, // 中
])
const decoded=decodeCTC(output,3,['A','中'])
assert.equal(decoded.text,'AA中')
assert.ok(decoded.confidence>0.97)
assert.deepEqual(decodeCTC(new Float32Array(),3,['A','中']),{text:'',confidence:0})
const line=(text: string,left: number,top: number)=>({text,left,top,height:24,confidence:0.99})
assert.equal(formatLines([line('7',70,102),line('const x = (a + 1);',0,160),line('中',0,100)]),'中 7\nconst x = (a + 1);')
console.log('CTC decoding, reading order and single character/code preservation: passed')
