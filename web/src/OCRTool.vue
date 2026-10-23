<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { NAlert, NButton, NProgress, useThemeVars } from 'naive-ui'
import type { OCRHost } from './runtime'
import { useOCR } from './composables/useOCR'
import ScreenSelection from './components/ScreenSelection.vue'
import OCRResult from './components/OCRResult.vue'
import { t } from './i18n'

const props = defineProps<{ host: OCRHost }>()
const { frame, selecting, selectionTarget, text, busy, capturing, progress, phase, error, empty, select, commitSelection, cancelSelection, recognize, cancel } = useOCR(props.host)
const theme = useThemeVars()
const colors = computed(() => ({ '--ocr-muted': theme.value.textColor3, '--ocr-border': theme.value.borderColor }))
onMounted(() => { void select() })
</script>

<template>
  <div class="onekvm-ocr" :style="colors" tabindex="-1" @keydown.stop @keyup.stop @wheel.stop>
    <div class="ocr-actions">
      <NButton :loading="capturing" :disabled="busy || selecting" @click="select">{{ t('select') }}</NButton>
      <NButton v-if="busy" @click="cancel">{{ t('cancel') }}</NButton>
      <NButton v-else-if="error && frame" @click="recognize">{{ t('retry') }}</NButton>
    </div>
    <p class="ocr-note">{{ t('hint') }}</p>
    <NAlert v-if="error" type="error" :show-icon="false" role="alert">{{ error }}</NAlert>
    <div v-if="busy" role="status" aria-live="polite">
      <p class="ocr-note">{{ t(phase) }} {{ progress }}%</p>
      <NProgress type="line" :percentage="progress" :show-indicator="false" />
    </div>
    <OCRResult v-model:text="text" :busy="busy" :empty="empty" />
    <p class="ocr-note ocr-privacy">{{ t('local') }}</p>
    <ScreenSelection v-if="selecting && frame && selectionTarget" :target="selectionTarget" :frame="frame" @select="commitSelection" @cancel="cancelSelection" />
  </div>
</template>
