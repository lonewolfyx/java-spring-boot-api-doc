import { chapters } from '~/data/practice'

export function usePractice() {
  const checked = useState<string[]>('practice-checks', () => [])
  const storageKey = 'spring-practice-v1'
  onMounted(() => {
    try {
      const value = JSON.parse(localStorage.getItem(storageKey) || '[]')
      if (Array.isArray(value)) checked.value = value
    } catch { /* Progress is optional. */ }
  })
  function toggle(key: string) {
    checked.value = checked.value.includes(key) ? checked.value.filter(k => k !== key) : [...checked.value, key]
    try {
      localStorage.setItem(storageKey, JSON.stringify(checked.value))
    } catch { /* Keep progress in memory. */ }
  }
  const completed = computed(() => chapters
    .filter(chapter => chapter.checks.every((_, i) => checked.value.includes(chapter.id + i)))
    .map(chapter => chapter.id))
  const next = computed(() => chapters.find(chapter => !completed.value.includes(chapter.id)))
  return { checked, toggle, completed, next }
}
