export type Appearance = 'Paper' | 'Night' | 'System'
export type Preferences = {
  theme: Appearance
  size: 'Standard' | 'Large' | 'Extra large'
  motion: boolean
  sendOnEnter: boolean
  badges: boolean
  previews: boolean
}
export const defaults: Preferences = {
  theme: 'Paper',
  size: 'Standard',
  motion: true,
  sendOnEnter: true,
  badges: true,
  previews: true,
}
export function validPrefs(raw: unknown): raw is Partial<Preferences> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false
  return Object.entries(raw).every(([key, v]) => {
    if (key === 'theme') return ['Paper', 'Night', 'System'].includes(v)
    if (key === 'size') return ['Standard', 'Large', 'Extra large'].includes(v)
    return Object.hasOwn(defaults, key) && typeof v === 'boolean'
  })
}
export function guestPrefs(): Preferences {
  try {
    const v = JSON.parse(localStorage.getItem('cs-guest-prefs') || 'null')
    if (validPrefs(v)) return { ...defaults, ...v }
    if (localStorage.getItem('cs-night') === 'true') return { ...defaults, theme: 'Night' }
  } catch {}
  return defaults
}
