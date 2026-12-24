
/**
 * Paleta de colores de acento y aplicador en vivo de variables CSS globales.
 * Permite cambiar la estética de la bóveda instantáneamente sin recargar la página.
 */

export const ACCENT_THEMES = [
  { name: 'Dorado', key: 'gold', color: '#C9A84C', dim: '#8a6f2e', light: '#E8D5A0' },
  { name: 'Zafiro', key: 'sapphire', color: '#378ADD', dim: '#1B4F93', light: '#8CB9F9' },
  { name: 'Esmeralda', key: 'emerald', color: '#1D9E75', dim: '#12644A', light: '#78D8B6' },
  { name: 'Rosa', key: 'rose', color: '#D4537E', dim: '#8E2D4D', light: '#F0A4BE' },
  { name: 'Amatista', key: 'amethyst', color: '#7F77DD', dim: '#4F47A6', light: '#B9B4F2' },
  { name: 'Ámbar', key: 'amber', color: '#E8853D', dim: '#A1541F', light: '#F5C29B' },
  { name: 'Rubí', key: 'ruby', color: '#E24B4A', dim: '#9E2D2C', light: '#F29695' },
]

export const FONT_SCALE_MAP = {
  small: { root: '13.5px', scale: '0.9' },
  medium: { root: '15px', scale: '1' },
  large: { root: '17px', scale: '1.14' },
}

function colorHex(hex) {
  return hex.startsWith('#') ? hex : `#${hex}`
}

export function applyAccentColor(hex) {
  if (!hex) return

  const color = colorHex(hex)
  const found = ACCENT_THEMES.find(
    t => t.color.toLowerCase() === color.toLowerCase()
  )

  const root = document.documentElement
  const dim = found ? found.dim : `${color}99`
  const light = found ? found.light : `${color}cc`

  root.style.setProperty('--gold', color)
  root.style.setProperty('--gold-dim', dim)
  root.style.setProperty('--gold-light', light)
  root.style.setProperty('--border', `${color}26`)
  root.style.setProperty('--border-h', `${color}59`)
}

export function applyTheme(theme = 'dark') {
  const root = document.documentElement
  const isLight = theme === 'light'

  root.setAttribute('data-theme', isLight ? 'light' : 'dark')

  if (isLight) {
    root.style.setProperty('--bg', '#F5F2EB')
    root.style.setProperty('--panel', '#EDEAE0')
    root.style.setProperty('--card', '#E5E2D8')
    root.style.setProperty('--hover', '#DEDAD0')
    root.style.setProperty('--border', 'rgba(139,110,46,0.2)')
    root.style.setProperty('--border-h', 'rgba(139,110,46,0.4)')
    root.style.setProperty('--text', '#1a1814')
    root.style.setProperty('--text-2', '#5a5040')
    root.style.setProperty('--text-3', '#8a8070')
    root.style.setProperty('--icon-color', '#1a1814')
  } else {
    root.style.setProperty('--bg', '#0E0D0B')
    root.style.setProperty('--panel', '#16150F')
    root.style.setProperty('--card', '#1E1C14')
    root.style.setProperty('--hover', '#252318')
    root.style.setProperty('--border', 'rgba(201,168,76,0.15)')
    root.style.setProperty('--border-h', 'rgba(201,168,76,0.35)')
    root.style.setProperty('--text', '#F0EAD6')
    root.style.setProperty('--text-2', '#9A9078')
    root.style.setProperty('--text-3', '#5A5445')
    root.style.setProperty('--icon-color', '#F0EAD6')
  }
}

export function applyFontSize(size = 'medium') {
  const root = document.documentElement
  const cfg = FONT_SCALE_MAP[size] || FONT_SCALE_MAP.medium

  root.setAttribute('data-font-size', FONT_SCALE_MAP[size] ? size : 'medium')
  root.style.setProperty('--fs-scale', cfg.scale)
  root.style.fontSize = cfg.root
}

export function applyUserAppearance(user) {
  applyTheme(user?.theme || 'dark')
  applyAccentColor(user?.accent_color || '#C9A84C')
  applyFontSize(user?.font_size || 'medium')
}
