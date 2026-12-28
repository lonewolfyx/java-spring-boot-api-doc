<script setup lang="ts">
import { useEventListener } from '@vueuse/core'
import { scopeOf } from '#shared/reference'

const { version, searchOpen, theme, saved } = useHandbook()
const route = useRoute()

useHead({
  titleTemplate: title => title ? title + ' · Spring Boot Docs' : 'Spring Boot Docs',
  htmlAttrs: { class: computed(() => theme.value) },
  meta: [{ name: 'theme-color', content: computed(() => theme.value === 'dark' ? '#0c0e11' : '#ffffff') }],
})
onMounted(() => {
  try {
    const preferences = JSON.parse(localStorage.getItem('spring-docs') || '{}')
    version.value = scopeOf(preferences.version)
    theme.value = preferences.theme === 'light' ? 'light' : 'dark'
    if (Array.isArray(preferences.saved)) saved.value = preferences.saved.filter((key: unknown) => typeof key === 'string')
  } catch { /* Keep the defaults when storage is unavailable. */ }
  watch([version, theme, saved], () => {
    try {
      localStorage.setItem('spring-docs', JSON.stringify({ version: version.value, theme: theme.value, saved: saved.value }))
    } catch { /* Preferences still apply to this session. */ }
  })
})

useEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    searchOpen.value = !searchOpen.value
  }
})
watch(() => route.fullPath, () => { searchOpen.value = false })
</script>

<template>
  <NuxtLoadingIndicator color="#67df9b" />
  <SiteHeader />
  <NuxtPage />
  <SearchDialog v-if="searchOpen" />
  <footer class="frame site-footer">
    <span>Spring Boot Docs</span>
    <a href="https://docs.spring.io/spring-boot/" target="_blank" rel="noopener">Spring Boot 官方文档 ↗</a>
  </footer>
</template>
