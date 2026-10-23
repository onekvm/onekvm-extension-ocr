export interface CapturedFrame { blob: Blob; width: number; height: number }
export interface FrameSelectionSession {
  readonly frame: CapturedFrame
  readonly target: HTMLElement
  readonly dispose: () => void
}
export interface OCRHost {
  assetURL: (path: string) => string
  beginFrameSelection?: (cancel: () => void) => Promise<FrameSelectionSession>
}

interface PluginRuntime {
  vue: Record<string, unknown>
  toolbox: { register: (extension: string, tool: string, definition: { apiVersion: 1; component: unknown; styles: string[] }) => void }
  i18n: { createTranslator: (catalogs: Record<string, Record<string, string>>) => (key: string) => string }
}
declare global { interface Window { OneKVMPluginUI: { v1: PluginRuntime } } }
export const runtime = window.OneKVMPluginUI.v1
