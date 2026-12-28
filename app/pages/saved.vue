<script setup lang="ts">
useHead({ title: '我的收藏' })
const { saved } = useHandbook()
const { data, status } = useAsyncData('saved-items', async () => {
  const ids = saved.value
  const items = []
  for (let i = 0; i < ids.length; i += 30) {
    const result = await $fetch('/api/reference', { query: { ids: ids.slice(i, i + 30).join(','), limit: 30 } })
    items.push(...result.items)
  }
  return items
}, { server: false, watch: [saved] })
</script>

<template>
  <main class="frame interior">
    <div class="page-title">
      <h1>我的收藏</h1>
      <p>此浏览器中收藏的所有版本的 API。</p>
    </div>
    <div v-if="saved.length" class="panel">
      <ApiRow v-for="item in data" :key="item.id" :item="item" />
      <p v-if="status === 'error'" class="empty">加载收藏失败</p>
    </div>
    <div v-else class="panel empty">
      <p>点击 API 旁的书签即可收藏。</p>
      <UiButton as-child class="mt-4"><NuxtLink to="/api-index">浏览 API 索引</NuxtLink></UiButton>
    </div>
  </main>
</template>
