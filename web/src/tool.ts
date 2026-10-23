import { h } from 'vue'
import OCRTool from './OCRTool.vue'
import styles from './style.css?inline'
import { runtime } from './runtime'
import { t } from './i18n'

const component = runtime.vue.Teleport && ['isRef', 'withKeys', 'nextTick'].every(key => typeof runtime.vue[key] === 'function')
  ? OCRTool
  : { setup: () => () => h('p', { role: 'status' }, t('upgrade')) }
runtime.toolbox.register('ocr', 'ocr', { apiVersion: 1, component, styles: [styles] })
