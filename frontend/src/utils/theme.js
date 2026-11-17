/**
 * Paleta de colores de acento y aplicador en vivo de variables CSS globales.
 * Permite cambiar la estética de la bóveda instantáneamente sin recargar la página.
 */

export const ACCENT_THEMES = [
  { name: 'Dorado',    key: 'gold',     color: '#C9A84C', dim: '#8a6f2e', light: '#E8D5A0' },
  { name: 'Zafiro',    key: 'sapphire', color: '#2B78E4', dim: '#1B4F93', light: '#8CB9F9' },
  { name: 'Esmeralda', key: 'emerald',  color: '#1D9E75', dim: '#12644A', light: '#78D8B6' },
  { name: 'Amatista',  key: 'amethyst', color: '#8E44AD', dim: '#5E2D74', light: '#C59EE1' },
  { name: 'Rubí',      key: 'ruby',     color: '#E24B4A', dim: '#9E2D2C', light: '#F29695' },
]

export function applyAccentColor(hex) {
  if (!hex) return
  const found = ACCENT_THEMES.find(t => t.color.toLowerCase() === hex.toLowerCase())
  const root = document.documentElement

  const color = hex
  const dim = found ? found.dim : hex + '99'
  const light = found ? found.light : hex + 'cc'

  root.style.setProperty('--gold', color)
  root.style.setProperty('--gold-dim', dim)
  root.style.setProperty('--gold-light', light)
  root.style.setProperty('--border', `${color}26`)
  root.style.setProperty('--border-h', `${color}59`)
}
