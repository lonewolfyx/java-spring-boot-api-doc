import { foundation } from './foundation'
import { compose } from './compose'
import { services } from './cloud'
import { reliability } from './reliability'
import { delivery } from './delivery'

export const stages = [
  { title: '架构与工程起步', chapters: [...foundation, compose] },
  { title: '服务通信与治理', chapters: services },
  { title: '数据一致性与故障恢复', chapters: reliability },
  { title: '交付与生产运维', chapters: delivery },
]
export const chapters = stages.flatMap(stage => stage.chapters)

const practical = new Set([
  'versions', 'local', 'contract', 'compose', 'discovery', 'routing',
  'consistency', 'recovery', 'sentinel', 'rocketmq', 'seata',
])

export function mode(id: string) {
  if (id === 'boundary') return '架构设计'
  return practical.has(id) ? '配套实操' : '生产扩展'
}

const searchText = chapters.map(chapter =>
  [chapter.title, chapter.goal, ...chapter.sections.flatMap(section => [section.title, section.text, section.code, section.note])]
    .join(' ').toLowerCase(),
)

export function matchChapters(term: string) {
  const keywords = term.trim().toLowerCase().split(/\s+/)
  return chapters.filter((_, index) => keywords.every(word => searchText[index]?.includes(word)))
    .sort((a, b) => Number(b.title.toLowerCase().includes(keywords[0]!)) - Number(a.title.toLowerCase().includes(keywords[0]!)))
}
