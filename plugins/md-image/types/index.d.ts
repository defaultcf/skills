export type ImageEntry =
  | { status: 'loading' }
  | { status: 'ready'; path: string; width: number; height: number }
  | { status: 'error'; reason: string }

declare module 'claude-code' {
  interface PluginState {
    'md-image': { images: Record<string, ImageEntry> }
  }
}
