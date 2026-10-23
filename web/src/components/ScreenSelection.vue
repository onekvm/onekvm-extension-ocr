<script setup lang="ts">
import { computed, nextTick, onMounted, shallowRef, Teleport } from 'vue'
import { NButton, useThemeVars } from 'naive-ui'
import type { CapturedFrame } from '../runtime'
import type { Crop } from '../crop'
import FrameSelection from './FrameSelection.vue'
import { t } from '../i18n'

const props = defineProps<{ target: HTMLElement; frame: CapturedFrame & { url: string } }>()
const emit = defineEmits<{ select: [crop: Crop | null]; cancel: [] }>()
const root = shallowRef<HTMLElement | null>(null)
const theme = useThemeVars()
const style = computed(() => ({
  background: theme.value.bodyColor,
  color: theme.value.textColor1,
  '--ocr-aspect': props.frame.width / props.frame.height,
  '--ocr-primary': theme.value.primaryColor,
  '--ocr-panel': theme.value.popoverColor,
  '--ocr-border': theme.value.borderColor,
}))
function keydown(event: KeyboardEvent) {
  if (event.key === 'Escape') { event.preventDefault(); emit('cancel') }
}
onMounted(async () => { await nextTick(); root.value?.focus({ preventScroll: true }) })
</script>

<template>
  <Teleport :to="target">
    <div ref="root" class="ocr-screen" :style="style"
      role="region" :aria-label="t('selectTitle')" tabindex="-1" data-toolbox-local
      @pointerdown.stop @pointerup.stop @click.stop @contextmenu.prevent
      @keydown.stop="keydown" @keyup.stop @wheel.stop.prevent>
      <FrameSelection :url="frame.url" @select="emit('select', $event)" />
      <div class="ocr-screen-controls">
        <span>{{ t('selectHint') }}</span>
        <NButton size="small" @click="emit('select', null)">{{ t('whole') }}</NButton>
        <NButton size="small" @click="emit('cancel')">{{ t('cancelSelection') }}</NButton>
      </div>
    </div>
  </Teleport>
</template>
