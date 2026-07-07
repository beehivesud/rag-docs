'use client'

import { useEffect, useState } from 'react'

export type ColorTheme = 'blue' | 'purple' | 'yellow' | 'orange'

const COLOR_THEME_KEY = 'color-theme'
const VALID_THEMES: ColorTheme[] = ['blue', 'purple', 'yellow', 'orange']

function getStoredTheme(): ColorTheme {
  if (typeof window === 'undefined') return 'blue'

  const stored = localStorage.getItem(COLOR_THEME_KEY)
  if (stored && VALID_THEMES.includes(stored as ColorTheme)) {
    return stored as ColorTheme
  }
  return 'blue'
}

export function useColorTheme() {
  const [colorTheme, setColorThemeState] = useState<ColorTheme>(getStoredTheme)

  useEffect(() => {
    document.documentElement.setAttribute('data-color-theme', colorTheme)
  }, [colorTheme])

  const setColorTheme = (theme: ColorTheme) => {
    setColorThemeState(theme)
    localStorage.setItem(COLOR_THEME_KEY, theme)
    document.documentElement.setAttribute('data-color-theme', theme)
  }

  return { colorTheme, setColorTheme }
}
