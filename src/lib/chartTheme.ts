function cssVar(name: string, fallback: string): string {
  if (typeof window === 'undefined') return fallback
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return value || fallback
}

export function getChartColors() {
  return {
    income: cssVar('--color-income', '#1d7a5b'),
    expense: cssVar('--color-expense', '#bf5a3f'),
    ink: cssVar('--color-ink', '#17211d'),
    inkSoft: cssVar('--color-ink-soft', '#44524c'),
    muted: cssVar('--color-muted', '#78847e'),
    line: cssVar('--color-line', '#e6e4dc'),
    lineStrong: cssVar('--color-line-strong', '#d5d2c8'),
    surface: cssVar('--color-surface', '#ffffff'),
    fontFamily: "'Plus Jakarta Sans', ui-sans-serif, system-ui, sans-serif",
  }
}

export const OTHER_SLICE_COLOR = '#b9b8ae'
