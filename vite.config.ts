import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

export default defineConfig(({ command }) => ({
  plugins: [vue()],
  // Serve built OCR assets byte-for-byte so development transforms do not
  // invalidate the integrity manifest used by the browser smoke tests.
  publicDir: command === 'serve' ? 'web/dist' : false,
  build: {
    lib: { entry: 'web/src/tool.ts', name: 'OneKVMOCR', formats: ['iife'], fileName: () => 'ocr-tool.js' },
    outDir: 'web/dist',
    rollupOptions: {
      external: ['vue', 'naive-ui'],
      output: { globals: { vue: 'OneKVMPluginUI.v1.vue', 'naive-ui': 'OneKVMPluginUI.v1.naive' } },
    },
  },
}))
