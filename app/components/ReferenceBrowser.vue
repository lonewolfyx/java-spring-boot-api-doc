<script setup lang="ts">
import { refDebounced } from '@vueuse/core'
import { ArrowUpRight, ChevronLeft, ChevronRight } from '@lucide/vue'
import { categories, versions } from '#shared/reference'

const props = defineProps<{ migration?: boolean }>()
const route = useRoute()
const router = useRouter()
const { version } = useHandbook()
const results = useTemplateRef('results')
const text = shallowRef(String(route.query.q || ''))
const term = refDebounced(text, 240)
const typeFilters = { all: '全部', ...categories }
const statusFilters = { changes: '全部变更', deprecated: '已弃用', removed: '已移除' }
const kind = computed(() => String(route.query.kind || 'all'))
const lifecycle = computed(() => props.migration ? String(route.query.status || 'changes') : '')
const page = computed(() => Math.max(1, Number(route.query.page) || 1))
const limit = 20
const query = computed(() => ({
  q: String(route.query.q || ''),
  version: version.value, kind: kind.value, status: lifecycle.value, page: page.value, limit,
}))
const { data, status, refresh } = await useFetch('/api/reference', { query })
const pages = computed(() => Math.ceil((data.value?.total || 0) / limit))

function update(key: string, value: string, replace = false) {
  const next = { ...route.query, page: undefined, [key]: value || undefined }
  const target = { path: route.path, query: next }
  return replace ? router.replace(target) : router.push(target)
}
async function changePage(n: number) {
  await update('page', n === 1 ? '' : String(n))
  results.value?.scrollIntoView({ block: 'start' })
}
watch(term, value => {
  if (value !== (route.query.q || '')) update('q', value, true)
})
watch(() => route.query.q, value => { text.value = String(value || '') })
watch(version, () => {
  if (version.value === '3.5' && lifecycle.value === 'removed') update('status', '', true)
  else if (page.value > 1) update('page', '', true)
})
</script>

<template>
  <main>
    <DocsHero v-if="migration" description="对比 Spring Boot 3.5 与 4.0，查看弃用时间、移除版本及替代 API">
      <template #title>弃用与<span>迁移</span></template>
      <HeroSearch v-model="text" class="index-search" label="搜索弃用与迁移" placeholder="搜索弃用 API、替代方案或包名…" />
      <div class="hot migration-links">
        <span>迁移参考</span>
        <NuxtLink to="/guides/upgrade">升级指南</NuxtLink>
        <a v-for="line in versions" :key="line" :href="'https://docs.spring.io/spring-boot/' + line + '/api/java/deprecated-list.html'" target="_blank" rel="noopener">
          {{ line }} 弃用清单<ArrowUpRight class="size-3" />
        </a>
      </div>
    </DocsHero>
    <DocsHero v-else description="按名称、包名或接口路径查找 Spring Boot 3.5 与 4.0 的 API">
      <template #title>API <span>索引</span></template>
      <HeroSearch v-model="text" class="index-search" label="筛选 API" placeholder="搜索注解、类、方法、包名或接口路径…" />
      <div class="hot">
        <span>常用 API</span>
        <NuxtLink to="/reference/bean">@Bean</NuxtLink>
        <NuxtLink to="/reference/getmapping">@GetMapping</NuxtLink>
        <NuxtLink to="/reference/springapplication.run" aria-label="SpringApplication.run()"><span class="max-md:hidden">SpringApplication.</span>run()</NuxtLink>
        <NuxtLink to="/reference/get-health">health</NuxtLink>
      </div>
    </DocsHero>
    <div ref="results" class="frame reference-body">
      <div class="browser-tools">
        <div class="pills" role="group" :aria-label="migration ? '变更状态' : 'API 类型'">
          <template v-if="migration">
            <button v-for="(label, id) in statusFilters" :key="id" :aria-pressed="lifecycle === id" :disabled="id === 'removed' && version === '3.5'" @click="update('status', id)">{{ label }}</button>
          </template>
          <template v-else>
            <button v-for="(label, id) in typeFilters" :key="id" :aria-pressed="kind === id" @click="update('kind', id)">{{ label }}</button>
          </template>
        </div>
        <div class="count-line">
          <span aria-live="polite">{{ version === 'all' ? '全部版本' : 'Spring Boot ' + version + '.x' }} · 共 {{ data?.total.toLocaleString('zh-CN') }} 项</span>
          <NuxtLink v-if="!migration" to="/migration">查看弃用与迁移 →</NuxtLink>
        </div>
      </div>
      <div class="panel" :aria-busy="status === 'pending'">
        <ApiRow v-for="item in data?.items" :key="item.id" :item="item" :migration="migration" />
        <div v-if="status === 'error'" class="empty">加载失败 <UiButton variant="link" @click="refresh()">重试</UiButton></div>
        <div v-else-if="!data?.items.length" class="empty">未找到匹配项，请调整关键词、类别或版本。</div>
      </div>
      <div v-if="pages > 1 || page > 1" class="pager">
        <UiButton variant="outline" :disabled="page <= 1" @click="changePage(page - 1)"><ChevronLeft />上一页</UiButton>
        <span>{{ page }} / {{ pages }}</span>
        <UiButton variant="outline" :disabled="page >= pages" @click="changePage(page + 1)">下一页<ChevronRight /></UiButton>
      </div>
    </div>
  </main>
</template>
