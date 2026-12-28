<script setup lang="ts">
import { ArrowUpRight, ChevronRight, Menu, TriangleAlert } from '@lucide/vue'
import { categories, versions, statusOf, type ApiDetail } from '#shared/reference'

const route = useRoute()
const { version } = useHandbook()
const { data, error } = await useFetch<ApiDetail>('/api/reference/' + encodeURIComponent(String(route.params.id)))
if (error.value || !data.value) throw createError({ statusCode: error.value?.statusCode ?? 404, statusMessage: 'API not found' })
const doc = data.value
const article = doc.article
const isHttp = doc.kind === 'http'
const isAnnotation = doc.kind === 'annotation'
const menu = shallowRef(false)
const notice = computed(() => statusOf(doc, version.value))
const fieldHeading = isAnnotation ? '常用属性' : '参数与返回值'
const source = computed(() => doc.sources[version.value === '3.5' ? '3.5' : '4.0'] ?? doc.sources['3.5'])
const toc = [
  ['overview', '概述'],
  ['versions', '版本与官方文档'],
  ...(article?.fields ? [['fields', fieldHeading]] : []),
  ...(article ? [['example', isHttp ? '请求示例' : '代码示例']] : []),
  ...(article?.response ? [['response', '响应示例']] : []),
  ...(doc.related.length || doc.owner ? [['related', '相关 API']] : []),
]
const links = [
  { label: '注解索引', path: '/api-index?kind=annotation' },
  { label: 'Java API', path: '/api-index?kind=java' },
  { label: 'HTTP 接口', path: '/api-index?kind=http' },
  { label: '弃用与迁移', path: '/migration' },
]
const groups = ['应用启动', 'Web 与 REST', '外部配置', '参数校验', '数据访问', '应用测试', 'Actuator']
useSeoMeta({ title: doc.name, description: doc.description })
</script>

<template>
  <main class="frame doc-layout">
    <aside class="side">
      <h3>参考手册</h3>
      <NuxtLink v-for="link in links" :key="link.path" :to="link.path" :class="{ active: link.path.endsWith(doc.kind) }">{{ link.label }}</NuxtLink>
      <h3>按模块查阅</h3>
      <NuxtLink v-for="group in groups" :key="group" :to="{ path: '/api-index', query: { q: group } }">{{ group }}</NuxtLink>
    </aside>
    <article class="doc">
      <div class="breadcrumbs">
        <NuxtLink to="/api-index">API 索引</NuxtLink><ChevronRight />
        <NuxtLink :to="'/api-index?kind=' + doc.kind">{{ categories[doc.kind] }}</NuxtLink>
        <UiSheet v-model:open="menu">
          <UiSheetTrigger as-child>
            <UiButton variant="ghost" size="sm" class="toc-menu"><Menu />目录</UiButton>
          </UiSheetTrigger>
          <UiSheetContent class="side drawer p-6">
            <UiSheetTitle>本页目录</UiSheetTitle>
            <UiSheetDescription class="sr-only">页面章节与参考手册</UiSheetDescription>
            <a v-for="[id, title] in toc" :key="id" :href="'#' + id" @click="menu = false">{{ title }}</a>
            <h3>参考手册</h3>
            <NuxtLink v-for="link in links" :key="link.path" :to="link.path">{{ link.label }}</NuxtLink>
            <h3>按模块查阅</h3>
            <NuxtLink v-for="group in groups" :key="group" :to="{ path: '/api-index', query: { q: group } }">{{ group }}</NuxtLink>
          </UiSheetContent>
        </UiSheet>
      </div>
      <header id="overview" class="doc-heading">
        <h1>{{ doc.name }}</h1><SaveButton :id="doc.id" :name="doc.name" />
      </header>
      <div class="tags">
        <UiBadge variant="secondary">{{ doc.module }}</UiBadge>
        <UiBadge v-for="v in doc.available" :key="v" variant="outline">v{{ v }}.x</UiBadge>
        <UiBadge v-if="notice" variant="outline" :class="notice === '已移除' ? 'removed' : 'deprecated'">{{ notice }}</UiBadge>
      </div>
      <p v-if="source?.packageName" class="qualified">{{ source.packageName }}</p>
      <p v-if="article">{{ article.overview }}</p>
      <p v-else>通过下方的官方 Javadoc 查看{{ doc.owner ? '成员声明、参数或返回类型' : '类型声明、继承关系和成员说明' }}。</p>
      <div v-if="doc.deprecated.length" class="warning">
        <strong><TriangleAlert class="size-4" />{{ doc.removed ? 'Spring Boot 4.0 已移除' : '弃用说明' }}</strong>
        <p v-if="article?.migration">{{ article.migration }}</p>
        <p v-else>请对照下方版本记录和官方弃用说明检查调用位置。</p>
        <NuxtLink v-if="doc.id === 'mockbean' || doc.id === 'spybean'" :to="'/reference/' + (doc.id === 'mockbean' ? 'mockitobean' : 'mockitospybean')">查看替代注解 →</NuxtLink>
      </div>
      <h2 id="versions">版本与官方文档</h2>
      <div class="panel">
        <div v-for="line in versions" :key="line" class="release-line">
          <div>
            <strong>Spring Boot {{ line }}.x</strong>
            <span v-if="line === '4.0' && doc.removed" class="removed">已移除</span>
            <span v-else-if="doc.sources[line]?.deprecated" class="deprecated">
              已弃用 {{ doc.sources[line]?.deprecated?.since ? '（自 ' + doc.sources[line]?.deprecated?.since + '）' : '' }}
            </span>
            <span v-else-if="doc.sources[line]" class="text-primary">可用</span>
            <span v-else>此版本未收录</span>
            <a v-if="doc.sources[line]" :href="doc.sources[line]?.url" target="_blank" rel="noopener">
              {{ doc.sources[line]?.release }} <ArrowUpRight class="size-4" />
            </a>
          </div>
          <p v-if="doc.sources[line]?.packageName && doc.sources[line]?.packageName !== source?.packageName" class="qualified">{{ doc.sources[line]?.packageName }}</p>
          <p v-if="doc.sources[line]?.deprecated?.removal && !doc.removed">计划移除版本 {{ doc.sources[line]?.deprecated?.removal }}</p>
          <p v-if="doc.sources[line]?.deprecated?.replacements.length">替代参考 · {{ doc.sources[line]?.deprecated?.replacements.join('、') }}</p>
        </div>
      </div>
      <template v-if="article?.fields">
        <h2 id="fields">{{ fieldHeading }}</h2>
        <div class="table-wrap panel">
          <table>
            <thead><tr><th>{{ isAnnotation ? '属性' : '名称' }}</th><th>类型</th><th>{{ isAnnotation ? '默认值' : '约定' }}</th><th>说明</th></tr></thead>
            <tbody><tr v-for="field in article.fields" :key="field[0]"><td v-for="(value, i) in field" :key="i">{{ value }}</td></tr></tbody>
          </table>
        </div>
      </template>
      <template v-if="article">
        <h2 id="example">{{ isHttp ? '请求示例' : '代码示例' }}</h2>
        <CodeExample :code="article.code" :language="isHttp ? 'Shell' : 'Java'" />
        <p v-if="article.note">{{ article.note }}</p>
        <template v-if="article.response">
          <h2 id="response">响应示例</h2>
          <CodeExample :code="article.response" :language="article.response.startsWith('{') ? 'JSON' : 'HTTP'" />
        </template>
      </template>
      <template v-if="doc.related.length || doc.owner">
        <h2 id="related">相关 API</h2>
        <div class="panel">
          <ApiRow v-if="doc.owner" :item="doc.owner" />
          <ApiRow v-for="item in doc.related" :key="item.id" :item="item" />
        </div>
      </template>
    </article>
    <aside class="side toc">
      <h3>本页目录</h3>
      <a v-for="[id, title] in toc" :key="id" :href="'#' + id">{{ title }}</a>
    </aside>
  </main>
</template>
