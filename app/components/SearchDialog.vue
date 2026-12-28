<script setup lang="ts">
import { Search, CornerDownLeft, Network } from '@lucide/vue'
import { refDebounced } from '@vueuse/core'
import { statusOf } from '#shared/reference'
import { matchChapters } from '~/data/practice'

const { searchOpen, version } = useHandbook()
const query = shallowRef('')
const term = refDebounced(query, 140)
const selected = shallowRef(0)
const input = useTemplateRef('input')
const options = computed(() => ({ q: term.value, version: version.value, limit: 8 }))
const { data, status } = useFetch('/api/reference', { query: options, lazy: true })
const results = computed(() => {
  const apis = (data.value?.items ?? []).map(item => ({
    href: '/reference/' + item.id, name: item.name, kind: item.kind,
    description: item.description, status: statusOf(item, version.value),
    label: item.module + ' · ' + item.available.join(' / '),
  }))
  const key = term.value.trim()
  if (!key) return apis
  const courses = matchChapters(key).slice(0, 2).map(chapter => ({
    href: '/microservices/' + chapter.id, name: chapter.title, kind: null,
    description: chapter.goal, status: '', label: '微服务实践',
  }))
  if (/^(微服务|sca|spring cloud alibaba)/i.test(key)) {
    courses.unshift({ href: '/microservices', name: '微服务最佳实践', kind: null, description: '从服务拆分到上线交付', status: '', label: '学习路径' })
  }
  return [...apis.slice(0, 8 - courses.length), ...courses]
})
watch(results, () => { selected.value = 0 })

function move(step: number) {
  if (!results.value.length) return
  selected.value = (selected.value + step + results.value.length) % results.value.length
  document.querySelector('#result-' + selected.value)?.scrollIntoView({ block: 'nearest' })
}
function openSelected() {
  const item = results.value[selected.value]
  searchOpen.value = false
  navigateTo(query.value === term.value && status.value === 'success' && item
    ? item.href
    : { path: '/api-index', query: { q: query.value } })
}
</script>

<template>
  <UiDialog v-model:open="searchOpen">
    <UiDialogContent class="search-dialog gap-0 overflow-hidden p-0 sm:max-w-2xl" @open-auto-focus.prevent="input?.focus()">
      <UiDialogTitle class="sr-only">搜索 API</UiDialogTitle>
      <UiDialogDescription class="sr-only">输入关键字，用方向键选择条目并回车打开</UiDialogDescription>
      <label class="search-field">
        <Search class="size-5" />
        <input ref="input" v-model="query" placeholder="搜索注解、类、方法或接口路径…" aria-label="搜索 API" @keydown.down.prevent="move(1)" @keydown.up.prevent="move(-1)" @keydown.enter.prevent="!$event.isComposing && openSelected()">
      </label>
      <div class="search-results">
        <p class="small-label">{{ query ? '搜索结果' : '常用 API' }} · {{ version === 'all' ? '全部版本' : 'v' + version + '.x' }}</p>
        <NuxtLink v-for="(item, i) in results" :id="'result-' + i" :key="item.href" class="search-option" :class="{ selected: selected === i }" :to="item.href" @mousemove="selected = i" @click="searchOpen = false">
          <CategoryIcon v-if="item.kind" :kind="item.kind" class="size-[18px]" />
          <Network v-else class="size-[18px] text-primary" />
          <div class="min-w-0 flex-1">
            <strong class="block truncate">{{ item.name }}</strong>
            <span class="block truncate">{{ item.description }}</span>
          </div>
          <span v-if="item.status" class="deprecated">{{ item.status }}</span>
          <span v-else class="hidden sm:block">{{ item.label }}</span>
          <CornerDownLeft class="size-4" :class="{ invisible: selected !== i }" />
        </NuxtLink>
        <div v-if="!results.length" class="empty">{{ status === 'pending' ? '搜索中…' : status === 'error' ? '搜索加载失败' : '未找到匹配的 API，请更换关键词或版本。' }}</div>
      </div>
      <NuxtLink class="search-more" :to="{ path: '/api-index', query: { q: query } }" @click="searchOpen = false">在 API 索引中查看全部结果 →</NuxtLink>
    </UiDialogContent>
  </UiDialog>
</template>
