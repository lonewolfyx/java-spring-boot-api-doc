import { mkdir, rename, writeFile } from 'node:fs/promises'
import { load } from 'cheerio'

const types = {
  class: '类',
  interface: '接口',
  'enum class': '枚举',
  'record class': '记录',
  'annotation interface': '注解',
}

async function download(version, file) {
  const url = 'https://docs.spring.io/spring-boot/' + version + '/api/java/' + file
  const response = await fetch(url, { signal: AbortSignal.timeout(30000) })
  if (!response.ok) throw new Error(url + ' ' + response.status)
  return response.text()
}

function readDeprecations(html) {
  const $ = load(html)
  const entries = new Map()
  $('.col-summary-item-name > a[href]').each((_, link) => {
    const key = decodeURIComponent($(link).attr('href'))
    const description = $(link).parent().next()
    const note = description.text().replace(/\s+/g, ' ')
    const since = note.match(/since (\d+\.\d+(?:\.\d+)?)/i)?.[1]
    const removal = note.match(/removal in (\d+\.\d+(?:\.\d+)?)/i)?.[1]
    const replacements = description.find('a, code').toArray()
      .filter(node => !$(node).parents('a').length)
      .map(node => $(node).text().trim())
    if (note.includes('in favor of Jackson 3') && !replacements.length) replacements.push('Jackson 3')
    entries.set(key, { since, removal, replacements })
  })
  return entries
}

async function readIndex(version) {
  const [classes, members, deprecated] = await Promise.all([
    download(version, 'allclasses-index.html'),
    download(version, 'member-search-index.js'),
    download(version, 'deprecated-list.html'),
  ])
  const $ = load(classes)
  const release = $('title').text().match(/Spring Boot (\d+\.\d+\.\d+)/)?.[1]
  if (!release?.startsWith(version + '.') || !deprecated.includes('Spring Boot ' + release + ' API'))
    throw new Error('Inconsistent release for ' + version)

  const index = new Map()
  const warnings = readDeprecations(deprecated)
  function add(href, label) {
    const key = decodeURIComponent(href)
    const row = [href, label]
    if (warnings.has(key)) row.push(warnings.get(key))
    index.set(key, row)
  }
  $('.col-first.all-classes-table > a:first-child').each((_, link) => {
    const kind = $(link).attr('title').split(' in ')[0]
    if (!types[kind]) throw new Error('Unexpected type ' + kind)
    add($(link).attr('href'), types[kind])
  })
  const typeCount = index.size
  const records = JSON.parse(members.slice(members.indexOf('['), members.lastIndexOf(']') + 1))
  for (const member of records) {
    const owner = member.p.replaceAll('.', '/') + '/' + member.c + '.html'
    add(owner + '#' + (member.u || member.l), member.l)
  }
  const missing = [...warnings.keys()].filter(key => !index.has(key))
  if (missing.length) throw new Error('Missing deprecated entries ' + missing.join(', '))
  if (typeCount < 2000 || records.length < 10000 || warnings.size < 30)
    throw new Error('Unexpectedly small index for ' + version)
  console.log({ release, typeCount, members: records.length, deprecated: warnings.size })
  return { release, rows: [...index.values()] }
}

const versions = await Promise.all(['3.5', '4.0'].map(readIndex))
await mkdir('server/assets', { recursive: true })
const path = 'server/assets/spring.json'
await writeFile(path + '.tmp', JSON.stringify(versions))
await rename(path + '.tmp', path)
