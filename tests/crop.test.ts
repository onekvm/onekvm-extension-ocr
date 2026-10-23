import assert from 'node:assert/strict'
import { cropFromPoints, pixelCrop } from '../web/src/crop.ts'

assert.deepEqual(cropFromPoints({ x: 0.8, y: 0.7 }, { x: -0.1, y: 1.4 }), { left: 0, top: 0.7, width: 0.8, height: 0.30000000000000004 })
assert.equal(cropFromPoints({ x: 0.3, y: 0.4 }, { x: 0.3, y: 0.9 }), null)
assert.deepEqual(pixelCrop({ left: 0.1, top: 0.2, width: 0.3, height: 0.4 }, 1920, 1080), { left: 192, top: 216, width: 576, height: 432 })
assert.deepEqual(pixelCrop({ left: 0.9999, top: 0.9999, width: 1, height: 1 }, 1920, 1080), { left: 1919, top: 1079, width: 1, height: 1 })
console.log('crop geometry: passed')
