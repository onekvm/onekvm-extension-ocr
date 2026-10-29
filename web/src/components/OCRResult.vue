<script setup lang="ts">
import { shallowRef, watch } from 'vue'
import { NButton, NInput, type InputInst } from 'naive-ui'
import { t } from '../i18n'
const props = defineProps<{ text: string; resultVersion: number; busy: boolean; empty: boolean }>()
const emit = defineEmits<{ 'update:text': [text: string] }>()
const input = shallowRef<InputInst | null>(null)
const copied = shallowRef(false)
const copyError = shallowRef(false)
watch(() => props.text, () => { copied.value = false; copyError.value = false })
watch(() => props.resultVersion, () => {
  if (props.busy || !props.text) return
  input.value?.focus()
  input.value?.select()
}, { flush: 'post' })
async function copy() {
  try { await navigator.clipboard.writeText(props.text); copied.value = true; copyError.value = false }
  catch { copyError.value = true }
}
</script>

<template>
  <section class="ocr-result" :aria-label="t('result')">
    <div class="ocr-row">
      <label for="onekvm-ocr-result">{{ t('result') }}</label>
      <n-button size="small" :disabled="!text || busy" @click="copy">{{ t(copied ? 'copied' : 'copy') }}</n-button>
    </div>
    <n-input ref="input" :value="text" @update:value="emit('update:text', $event)" type="textarea" :disabled="busy"
      :input-props="{ id: 'onekvm-ocr-result', spellcheck: false, 'aria-label': t('result') }"
      :placeholder="t('placeholder')" :autosize="{ minRows: 5, maxRows: 12 }" />
    <p v-if="empty || copyError" role="status" class="ocr-note">{{ t(copyError ? 'copyFailed' : 'empty') }}</p>
  </section>
</template>
