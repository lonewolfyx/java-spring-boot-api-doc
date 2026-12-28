export const versions = ['3.5', '4.0'] as const
export type Version = typeof versions[number]
export type Scope = Version | 'all'
export const categories = { annotation: '注解', java: 'Java API', http: 'HTTP 接口' }
export type Category = keyof typeof categories

export interface Deprecation {
  since?: string
  removal?: string
  replacements: string[]
}

export interface Source {
  release: string
  url: string
  deprecated?: Deprecation
  packageName?: string
}

export interface Summary {
  id: string
  name: string
  kind: Category
  module: string
  description: string
  available: Version[]
  deprecated: Version[]
  removed: boolean
  change?: string
}

export interface Article {
  overview: string
  fields?: string[][]
  code: string
  note?: string
  response?: string
  migration?: string
}

export interface ApiDetail extends Summary {
  sources: Partial<Record<Version, Source>>
  article?: Article
  related: Summary[]
  owner?: Summary
}

export function scopeOf(value: unknown): Scope {
  return value === '3.5' || value === '4.0' ? value : 'all'
}

export function statusOf(item: Summary, version: Scope) {
  if (version !== '3.5' && item.removed) return '已移除'
  if (version === 'all' ? item.deprecated.length : item.deprecated.includes(version)) return '已弃用'
  return ''
}
