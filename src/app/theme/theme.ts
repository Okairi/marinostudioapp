import { createTheme } from '@mui/material/styles'

export type ThemeMode = 'dark' | 'light'

const dark = {
  base: '#111217',
  panel: '#191a21',
  raised: '#202129',
  line: '#2c2e39',
  text: '#eef0f7',
  muted: '#a2a6ba',
  accent: '#a99bff',
  selection: '#2d2748',
  selectionBorder: '#66558f',
  onAccent: '#171325',
  session: '#d2ad73',
  screen: '#0c0d11',
  'composition-matte': '#000000',
  'composition-label': '#eef0f7',
  trackText: '#e2b9fa',
  trackTextBg: '#342640',
  trackVideo: '#bdc5ff',
  trackVideoBg: '#282d49',
  trackAudio: '#8cdbbf',
  trackAudioBg: '#213c39',
} as const

const light: Record<keyof typeof dark, string> = {
  base: '#eaebf2',
  panel: '#fafaff',
  raised: '#f0f0f7',
  line: '#c8cada',
  text: '#212237',
  muted: '#55596f',
  accent: '#5440a7',
  selection: '#e8e0fc',
  selectionBorder: '#9b89d1',
  onAccent: '#ffffff',
  session: '#8a571c',
  screen: '#f5f5fa',
  'composition-matte': '#000000',
  'composition-label': '#eef0f7',
  trackText: '#662783',
  trackTextBg: '#f0def7',
  trackVideo: '#3b478f',
  trackVideoBg: '#e1e5fb',
  trackAudio: '#175c49',
  trackAudioBg: '#d8eee6',
}

function createEditorTheme(mode: ThemeMode) {
  const colors = mode === 'dark' ? dark : light
  return createTheme({
    palette: {
      mode,
      primary: { main: colors.accent, contrastText: colors.onAccent },
      background: { default: colors.base, paper: colors.panel },
      text: { primary: colors.text, secondary: colors.muted },
      divider: colors.line,
    },
    shape: { borderRadius: 6 },
    typography: {
      fontFamily: 'Inter, system-ui, -apple-system, "Segoe UI", sans-serif',
      fontSize: 13,
      button: { fontWeight: 650, textTransform: 'none' },
    },
    components: {
      MuiButton: { defaultProps: { disableElevation: true, size: 'small' } },
      MuiIconButton: { defaultProps: { size: 'small' } },
      MuiTooltip: { defaultProps: { enterDelay: 350, arrow: true } },
      MuiCssBaseline: {
        styleOverrides: {
          ':root': Object.fromEntries(Object.entries(colors).map(([name, value]) => [`--${name}`, value])),
          'html, body, #root': { height: '100%' },
          ':focus-visible': { outline: `2px solid ${colors.accent}`, outlineOffset: 2 },
        },
      },
    },
  })
}

export const themes = { dark: createEditorTheme('dark'), light: createEditorTheme('light') }

