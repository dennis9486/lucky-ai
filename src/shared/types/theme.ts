export type ThemeMode = 'system' | 'light' | 'dark'
export type ThemePreset = 'default' | 'codex'
export type ReduceMotion = 'system' | 'on' | 'off'
export type DiffMarkers = 'color' | 'plus-minus'
export type DockIconStyle = 'default' | 'codex-light' | 'codex-dark'

export interface ThemePalette {
  accent: string
  background: string
  foreground: string
  contrast: number
  translucentSidebar: boolean
}

export interface ThemeSettings {
  mode: ThemeMode
  preset: ThemePreset
  light: ThemePalette
  dark: ThemePalette
  uiFont: string
  codeFont: string
  uiFontSize: number
  codeFontSize: number
  usePointerCursor: boolean
  reduceMotion: ReduceMotion
  diffMarkers: DiffMarkers
  fontSmoothing: boolean
  dockIcon: DockIconStyle
}

export const DEFAULT_UI_FONT =
  '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
export const DEFAULT_CODE_FONT =
  'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace'

/**
 * 2026-12 全新视觉:default = 「纯粹黑白」(纯白底/近黑文字/黑为唯一强调,暗色同配方反转);
 * codex = 旧版经典蓝,保留为可选怀旧预设。
 */
export const THEME_PRESETS: Record<ThemePreset, { light: ThemePalette; dark: ThemePalette }> = {
  default: {
    light: {
      accent: '#0f0f0f',
      background: '#ffffff',
      foreground: '#0f0f0f',
      contrast: 45,
      translucentSidebar: true
    },
    dark: {
      accent: '#f5f5f5',
      background: '#0a0a0a',
      foreground: '#f5f5f5',
      contrast: 52,
      translucentSidebar: true
    }
  },
  codex: {
    light: {
      accent: '#339cff',
      background: '#ffffff',
      foreground: '#1a1a1a',
      contrast: 45,
      translucentSidebar: true
    },
    dark: {
      accent: '#339cff',
      background: '#0d0d0d',
      foreground: '#ececec',
      contrast: 60,
      translucentSidebar: true
    }
  }
}

/**
 * 历史默认调色板:用户若从未自定义(存的就是这些旧预设值),升级后自动迁移到新默认;
 * 主动改过颜色的用户不受影响。
 */
export const LEGACY_PRESET_PALETTES: ReadonlyArray<Pick<ThemePalette, 'accent' | 'background' | 'foreground' | 'contrast'>> = [
  { accent: '#2563eb', background: '#ffffff', foreground: '#1a1a1a', contrast: 42 },
  { accent: '#0ea5e9', background: '#141414', foreground: '#ececec', contrast: 68 },
  { accent: '#339cff', background: '#ffffff', foreground: '#1a1a1a', contrast: 45 },
  { accent: '#339cff', background: '#0d0d0d', foreground: '#ececec', contrast: 60 }
]

export const DEFAULT_THEME_SETTINGS: ThemeSettings = {
  mode: 'system',
  preset: 'default',
  light: { ...THEME_PRESETS.default.light },
  dark: { ...THEME_PRESETS.default.dark },
  uiFont: DEFAULT_UI_FONT,
  codeFont: DEFAULT_CODE_FONT,
  uiFontSize: 14,
  codeFontSize: 12,
  usePointerCursor: false,
  reduceMotion: 'system',
  diffMarkers: 'color',
  fontSmoothing: true,
  dockIcon: 'default'
}
