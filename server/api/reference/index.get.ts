import { scopeOf } from '#shared/reference'

export default defineEventHandler(async (event) => {
  const params = getQuery(event)
  const version = scopeOf(params.version)
  const kind = params.kind
  const term = String(params.q || '').trim().toLowerCase()
  const words = term.split(/\s+/)
  const limit = Math.min(100, Math.max(1, Number(params.limit) || 20))
  const page = Math.max(1, Math.floor(Number(params.page) || 1))
  const { records, list } = await catalog()
  const candidates = typeof params.ids === 'string'
    ? params.ids.split(',').map(id => records.get(id)).filter(record => !!record)
    : list
  const results = candidates.filter(({ summary: item, search }) => {
    if (kind && kind !== 'all' && item.kind !== kind) return false
    if (params.status === 'removed') {
      if (!item.removed || version === '3.5') return false
    } else {
      const includeRemoval = item.removed && (params.status === 'changes' || !!term)
      if (version !== 'all' && !item.available.includes(version) && !includeRemoval) return false
      if (params.status === 'changes' || params.status === 'deprecated') {
        if (!item.deprecated.length) return false
        if (params.status === 'deprecated' && item.removed && version !== '3.5') return false
        if (version !== 'all' && !item.deprecated.includes(version) && !item.removed) return false
      }
    }
    return !term || words.every(word => search.includes(word))
  })
  if (term) {
    const key = term.replace(/^@/, '').replace(/\(\)$/, '')
    function rank(name: string) {
      const title = name.toLowerCase().replace(/^@/, '').replace(/\(\)$/, '')
      if (title === key || title === 'get /actuator/' + key) return 0
      if (title.startsWith(key)) return 1
      return title.includes(key) ? 2 : 3
    }
    results.sort((a, b) => rank(a.summary.name) - rank(b.summary.name))
  }
  return {
    total: results.length,
    items: results.slice((page - 1) * limit, page * limit).map(record => record.summary),
  }
})
