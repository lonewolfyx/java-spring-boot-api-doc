<script setup lang="ts">
import { ArrowUpRight } from '@lucide/vue'
import { guides } from '~/data/guides'

const route = useRoute()
const guide = guides.find(g => g.id === route.params.id)
if (!guide) throw createError({ statusCode: 404, statusMessage: 'Guide not found' })
useHead({ title: guide.title })
const { data } = await useFetch('/api/reference', { query: { ids: guide.ids.join(',') } })
</script>

<template>
  <main class="frame interior guide-article">
    <NuxtLink to="/guides" class="back">← 场景指南</NuxtLink>
    <div class="page-title">
      <h1>{{ guide.title }}</h1>
      <p>{{ guide.intro }}</p>
    </div>
    <ol class="steps">
      <li v-for="step in guide.steps" :key="step">{{ step }}</li>
    </ol>
    <div v-if="guide.id === 'upgrade'" class="crosslinks">
      <NuxtLink to="/migration">检查弃用清单 <ArrowUpRight /></NuxtLink>
      <a href="https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.0-Migration-Guide" rel="noopener" target="_blank">官方迁移指南 <ArrowUpRight /></a>
    </div>
    <div class="section-title mt-10"><h2>相关 API 与示例</h2></div>
    <div class="panel">
      <ApiRow v-for="item in data?.items" :key="item.id" :item="item" />
    </div>
  </main>
</template>
