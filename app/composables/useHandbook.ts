import type { Scope } from '#shared/reference'

export function useHandbook() {
  const version = useState<Scope>('scope', () => 'all')
  const searchOpen = useState('search-open', () => false)
  const saved = useState<string[]>('saved', () => [])
  const theme = useState<'dark' | 'light'>('theme', () => 'dark')

  function toggleSave(id: string) {
    saved.value = saved.value.includes(id)
      ? saved.value.filter(key => key !== id)
      : [id, ...saved.value]
  }

  return { version, searchOpen, theme, saved, toggleSave }
}
