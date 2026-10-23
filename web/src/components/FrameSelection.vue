<script setup lang="ts">
import { computed, onBeforeUnmount, shallowRef } from 'vue'
import { cropFromPoints, type Crop, type Point } from '../crop'
import { t } from '../i18n'

defineProps<{ url: string }>()
const emit = defineEmits<{ select: [crop: Crop]; dragging: [value: boolean] }>()
const start = shallowRef<Point | null>(null)
const draft = shallowRef<Crop | null>(null)
let drag: { id: number; target: HTMLElement; bounds: DOMRect } | null = null
const style = computed(() => draft.value ? {
  left: `${draft.value.left * 100}%`, top: `${draft.value.top * 100}%`,
  width: `${draft.value.width * 100}%`, height: `${draft.value.height * 100}%`,
} : undefined)
function point(event: PointerEvent): Point {
  const bounds = drag!.bounds
  return { x: (event.clientX - bounds.left) / bounds.width, y: (event.clientY - bounds.top) / bounds.height }
}
function down(event: PointerEvent) {
  if (drag || !event.isPrimary || event.button !== 0) return
  event.preventDefault()
  const target = event.currentTarget as HTMLElement
  const bounds = target.getBoundingClientRect()
  if (!bounds.width || !bounds.height) return
  drag = { id: event.pointerId, target, bounds }
  start.value = point(event)
  draft.value = null
  // Keep receiving release even when a fast drag leaves the image or the
  // browser loses pointer capture. Capture phase also covers the host toolbar.
  window.addEventListener('pointermove', move, true)
  window.addEventListener('pointerup', finish, true)
  window.addEventListener('pointercancel', cancel, true)
  window.addEventListener('blur', reset)
  target.focus({ preventScroll: true })
  try { target.setPointerCapture(event.pointerId) } catch { /* Window listeners remain active. */ }
  emit('dragging', true)
}
function move(event: PointerEvent) {
  if (!drag || drag.id !== event.pointerId || !start.value) return
  event.preventDefault()
  event.stopPropagation()
  draft.value = cropFromPoints(start.value, point(event))
}
function reset() {
  const current = drag
  drag = null
  start.value = null
  draft.value = null
  window.removeEventListener('pointermove', move, true)
  window.removeEventListener('pointerup', finish, true)
  window.removeEventListener('pointercancel', cancel, true)
  window.removeEventListener('blur', reset)
  if (current?.target.hasPointerCapture(current.id)) current.target.releasePointerCapture(current.id)
  if (current) emit('dragging', false)
}
function cancel(event: PointerEvent) {
  if (drag?.id !== event.pointerId) return
  event.stopPropagation()
  reset()
}
function finish(event: PointerEvent) {
  if (!drag || drag.id !== event.pointerId || !start.value) return
  event.preventDefault()
  event.stopPropagation()
  const crop = cropFromPoints(start.value, point(event))
  reset()
  if (crop) emit('select', crop)
}
onBeforeUnmount(reset)
</script>

<template>
  <div class="ocr-preview" tabindex="0" :aria-label="t('selectHint')"
    @pointerdown="down">
    <img :src="url" :alt="t('preview')" draggable="false" />
    <div v-if="draft" class="ocr-selection" :style="style" />
  </div>
</template>
