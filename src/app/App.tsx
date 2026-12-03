import { useState } from 'react'

import { CssBaseline, ThemeProvider } from '@mui/material'
import { themes, type ThemeMode } from './theme/theme'
import { Editor } from '../features/editor/Editor'
import '../features/editor/editor.css'

const themeKey = 'framestudio.theme'

function readTheme(): ThemeMode {
  try {
    return localStorage.getItem(themeKey) === 'light' ? 'light' : 'dark'
  } catch {
    return 'dark'
  }
}

export function App() {
  const [mode, setMode] = useState(readTheme)

  function toggleTheme() {
    const next = mode === 'dark' ? 'light' : 'dark'
    setMode(next)
    try {
      localStorage.setItem(themeKey, next)
    } catch {
      // The active theme still works when browser storage is unavailable.
    }
  }

  return (
    <ThemeProvider theme={themes[mode]}>
      <CssBaseline enableColorScheme />
      <Editor mode={mode} onToggleTheme={toggleTheme} />
    </ThemeProvider>
  )
}

