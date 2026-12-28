<script setup lang="ts">
import { ArrowUpRight, Network } from '@lucide/vue'
import { guides } from '~/data/guides'

useHead({ title: '场景指南' })
const search = shallowRef('')
const shortcuts = [
  ['快速启动', 'startup'],
  ['REST API', 'rest'],
  ['参数校验', 'validation'],
  ['事务管理', 'transactions'],
]
const entries = [
  {
    path: '/microservices', icon: Network, title: '从零搭建微服务体系',
    intro: '从订单与库存的拆分到灰度发布、故障恢复和对账。',
    keywords: 'Spring Cloud Alibaba Nacos Sentinel RocketMQ Seata Docker Compose 网关',
  },
  ...guides.map(guide => ({
    path: '/guides/' + guide.id, icon: guide.icon, title: guide.title, intro: guide.intro,
    keywords: [guide.id, shortcuts.find(([, id]) => id === guide.id)?.[0], ...guide.steps, ...guide.ids].join(' '),
  })),
]
const matched = computed(() => {
  const words = search.value.trim().toLowerCase().split(/\s+/)
  return entries.filter(({ title, intro, keywords }) => {
    const content = [title, intro, keywords].join(' ').toLowerCase()
    return words.every(word => content.includes(word.replace(/^@/, '')))
  })
})
</script>

<template>
  <main>
    <DocsHero description="从实际开发任务出发，查找实现步骤、相关 API 和代码示例">
      <template #title>场景<span>指南</span></template>
      <HeroSearch v-model="search" label="搜索场景指南" placeholder="搜索开发任务、注解或关键词…" />
      <div class="hot">
        <span>热门场景</span>
        <NuxtLink v-for="[name, id] in shortcuts" :key="id" :to="'/guides/' + id">{{ name }}</NuxtLink>
      </div>
    </DocsHero>
    <div class="frame home-body">
      <div v-if="matched.length" class="guide-grid">
        <NuxtLink v-for="guide in matched" :key="guide.path" :to="guide.path" class="panel quick-link annotation">
          <component :is="guide.icon" class="text-primary" />
          <ArrowUpRight class="go-icon" />
          <h2>{{ guide.title }}</h2>
          <p>{{ guide.intro }}</p>
        </NuxtLink>
      </div>
      <p v-else role="status" class="panel empty">没有匹配的指南，试试「事务」「校验」或「@RestController」。</p>
    </div>
  </main>
</template>
