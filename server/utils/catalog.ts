import { createHash } from 'node:crypto'
import { versions, type Article, type Deprecation, type Source, type Summary, type Version } from '#shared/reference'
import { articles } from '../data/annotations'
import { endpoints } from '../data/endpoints'

interface Release {
  release: string
  rows: [string, string, Deprecation?][]
}

interface RecordData {
  summary: Summary
  sources: Partial<Record<Version, Source>>
  article?: Article
  owner?: RecordData
  children: RecordData[]
  search: string
}

function javadocPath(path: string) {
  const [name, anchor] = path.split('#')
  return name!.replaceAll('.', '/') + '.html' + (anchor ? '#' + anchor : '')
}

function newRecord(id: string, name: string, kind: Summary['kind'], module: string, description: string): RecordData {
  return {
    summary: { id, name, kind, module, description, available: [], deprecated: [], removed: false },
    sources: {},
    children: [],
    search: '',
  }
}

async function buildCatalog() {
  const releases = await useStorage('assets:server').getItem<Release[]>('spring.json')
  if (!releases) throw new Error('Run pnpm sync:api to build the Spring index')
  const records = new Map<string, RecordData>()
  const documented = new Map<string, RecordData>()
  for (const entry of articles) {
    const { name, path, path4, description, module, framework, ...article } = entry
    const id = name.replace(/[@()]/g, '').toLowerCase()
    const record = newRecord(id, name, name.startsWith('@') ? 'annotation' : 'java', module, description)
    records.set(id, record)
    record.article = article
    if (framework) {
      for (const version of versions) {
        const line = version === '3.5' ? '6.2' : '7.0'
        record.sources[version] = {
          release: 'Spring Framework ' + line,
          url: `https://docs.spring.io/spring-framework/docs/${line}.x/javadoc-api/${javadocPath(path)}`,
          packageName: path,
        }
      }
    } else {
      documented.set(javadocPath(path), record)
      if (path4) documented.set(javadocPath(path4), record)
    }
  }

  for (const endpoint of endpoints) {
    const record = newRecord(endpoint.id, endpoint.name, 'http', 'Actuator', endpoint.description)
    record.article = endpoint.article
    for (const version of versions) {
      record.sources[version] = {
        release: 'Actuator ' + version,
        url: `https://docs.spring.io/spring-boot/${version}/api/rest/actuator/${endpoint.endpoint}.html`,
      }
    }
    records.set(record.summary.id, record)
  }

  for (const { release, rows } of releases) {
    const version = versions.find(v => release.startsWith(v + '.'))!
    const owners = new Map<string, RecordData>()
    for (const [href, label, deprecated] of rows) {
      const [file, member] = href.split('#') as [string, string?]
      const qualified = file.replace(/\.html$/, '').replaceAll('/', '.')
      const type = file.slice(file.lastIndexOf('/') + 1, -5)
      const owner = member ? owners.get(file) : undefined
      const curated = documented.get(href)
      const id = curated?.summary.id ?? type.toLowerCase() + '-' + createHash('sha256').update(href).digest('hex').slice(0, 12)
      let record = records.get(id)
      if (!record) {
        const kind = label === '注解' ? 'annotation' : 'java'
        const name = member ? type + '.' + label : (kind === 'annotation' ? '@' : '') + type
        const module = member ? (label.includes('(') ? '方法' : '字段') : label
        record = newRecord(id, name, kind, 'Spring Boot · ' + module, qualified)
        records.set(id, record)
      }
      if (owner && !record.owner) {
        record.owner = owner
        owner.children.push(record)
      }
      if (!member) owners.set(file, record)
      record.sources[version] = {
        release: 'Spring Boot ' + release,
        url: `https://docs.spring.io/spring-boot/${version}/api/java/${href}`,
        packageName: qualified,
        deprecated,
      }
    }
  }
  const list = [...records.values()]
  for (const record of list) {
    const { summary, sources, article } = record
    summary.available = versions.filter(v => sources[v])
    summary.deprecated = versions.filter(v => sources[v]?.deprecated)
    // A missing symbol can also indicate a package move. Only mark scheduled removals absent in 4.0.
    summary.removed = !sources['4.0'] && sources['3.5']?.deprecated?.removal === '4.0.0'
    const warning = sources['4.0']?.deprecated ?? sources['3.5']?.deprecated
    if (warning) {
      const changes = []
      if (warning.since) changes.push(warning.since + ' 起弃用')
      if (warning.removal) changes.push((summary.removed ? '已移除于 ' : '计划移除于 ') + warning.removal)
      if (warning.replacements.length) changes.push('替代参考 ' + warning.replacements.join('、'))
      if (changes.length) summary.change = changes.join(' · ')
    }
    record.search = [summary.name, summary.description, summary.module, article?.overview,
      article?.migration, summary.change, ...Object.values(sources).map(s => s.packageName)].join(' ').toLowerCase()
    if (!summary.available.length) throw new Error('Unmatched article ' + summary.name)
  }
  list.sort((a, b) => Number(!!b.article) - Number(!!a.article) || Number(!!a.owner) - Number(!!b.owner))
  return { list, records }
}

let cache: ReturnType<typeof buildCatalog> | undefined
export function catalog() {
  cache ??= buildCatalog().catch((error) => {
    cache = undefined
    throw error
  })
  return cache
}
