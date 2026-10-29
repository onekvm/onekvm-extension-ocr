import { onBeforeUnmount, shallowRef } from 'vue'
import type { CapturedFrame, FrameSelectionSession, OCRHost } from '../runtime'
import type { Crop } from '../crop'
import { pixelCrop } from '../crop'
import { createOCREngine } from '../ocr-engine'
import { t } from '../i18n'

export function useOCR(host: OCRHost) {
  const frame = shallowRef<(CapturedFrame & { url: string }) | null>(null)
  const crop = shallowRef<Crop | null>(null)
  const selecting = shallowRef(false)
  const selectionTarget = shallowRef<HTMLElement | null>(null)
  let selection: FrameSelectionSession | undefined
  const text = shallowRef('')
  const resultVersion = shallowRef(0)
  const busy = shallowRef(false)
  const capturing = shallowRef(false)
  const progress = shallowRef(0)
  const phase = shallowRef('loading')
  const error = shallowRef('')
  const empty = shallowRef(false)
  let engine: ReturnType<typeof createOCREngine> | undefined
  let generation = 0
  let mounted = true

  function cancel() {
    generation++
    engine?.stop()
    engine = undefined
    busy.value = false
  }
  async function select() {
    if (!mounted || capturing.value || busy.value || selecting.value) return
    if (!host.beginFrameSelection) { error.value = t('upgrade'); return }
    capturing.value = true
    error.value = ''
    try {
      const session = await host.beginFrameSelection(cancelSelection)
      if (!mounted) { session.dispose(); return }
      selection = session
      selectionTarget.value = session.target
      const next = session.frame
      if (frame.value) URL.revokeObjectURL(frame.value.url)
      frame.value = { ...next, url: URL.createObjectURL(next.blob) }
      selecting.value = true
    } catch { cancelSelection(); if (mounted) error.value = t('noFrame') }
    finally { if (mounted) capturing.value = false }
  }
  function cancelSelection() {
    selecting.value = false
    selection?.dispose()
    selection = undefined
    selectionTarget.value = null
  }
  function commitSelection(region: Crop | null) {
    if (!mounted || !selecting.value) return
    cancelSelection()
    crop.value = region
    text.value = ''
    void recognize()
  }
  async function recognize() {
    const source = frame.value
    if (!mounted || !source || busy.value || selecting.value) return
    const current = ++generation
    busy.value = true
    error.value = ''
    empty.value = false
    progress.value = 0
    phase.value = 'loading'
    try {
      engine ??= createOCREngine(host.assetURL, (status, value) => {
        if (!mounted || !busy.value) return
        phase.value = status === 'recognizing text' ? 'recognizing' : 'loading'
        progress.value = Math.round(value * 100)
      })
      // One mixed-language model detects text regions before recognizing them.
      const result = await engine.recognize(source.blob,
        crop.value ? pixelCrop(crop.value, source.width, source.height) : undefined)
      if (current !== generation) return
      text.value = result
      empty.value = !result
      resultVersion.value++
    } catch {
      if (current !== generation) return
      error.value = t('failed')
      engine?.stop()
      engine = undefined
    } finally { if (current === generation) busy.value = false }
  }
  onBeforeUnmount(() => {
    mounted = false
    cancelSelection()
    cancel()
    if (frame.value) URL.revokeObjectURL(frame.value.url)
  })
  return { frame, selecting, selectionTarget, text, resultVersion, busy, capturing, progress, phase, error, empty, select, commitSelection, cancelSelection, recognize, cancel }
}
