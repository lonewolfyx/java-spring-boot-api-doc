import type { ApiDetail } from '#shared/reference'

export default defineEventHandler(async (event): Promise<ApiDetail> => {
  const { list, records } = await catalog()
  const record = records.get(getRouterParam(event, 'id')!)
  if (!record) throw createError({ statusCode: 404, statusMessage: 'API not found' })
  const { summary, sources, article, owner, children } = record
  const related = children.length
    ? children
    : list.filter(r => r !== record && r.summary.module === summary.module && r.article).slice(0, 6)
  return { ...summary, sources, article, owner: owner?.summary, related: related.map(r => r.summary) }
})
