<script setup lang="ts">
import { Bookmark, GitBranch, Menu, Moon, Search, Sun } from '@lucide/vue'
import { versions } from '#shared/reference'

const route = useRoute()
const { theme, searchOpen, version } = useHandbook()
const menu = shallowRef(false)
const links = [
  { name: '首页', path: '/' },
  { name: 'API 索引', path: '/api-index' },
  { name: '场景指南', path: '/guides' },
  { name: '微服务实践', path: '/microservices' },
  { name: '弃用与迁移', path: '/migration' },
]
function active(path: string) {
  if (path === '/') return route.path === '/'
  return route.path.startsWith(path) || (path === '/api-index' && route.path.startsWith('/reference/'))
}
</script>

<template>
  <header class="site-header">
    <div class="frame header-inner">
      <NuxtLink to="/" class="wordmark"><img src="/leaf.svg" alt="" width="34" height="34">Spring Boot Docs</NuxtLink>
      <nav class="main-nav">
        <NuxtLink v-for="item in links" :key="item.path" :to="item.path" :class="{ active: active(item.path) }">{{ item.name }}</NuxtLink>
      </nav>
      <div class="header-actions">
        <UiButton v-if="route.path !== '/'" variant="ghost" size="icon" aria-label="搜索" @click="searchOpen = true"><Search class="size-[18px]" /></UiButton>
        <UiSelect v-model="version">
          <UiSelectTrigger class="scope-trigger" aria-label="选择 Spring Boot 版本">
            <GitBranch class="size-4" />
            <UiSelectValue />
          </UiSelectTrigger>
          <UiSelectContent align="end">
            <UiSelectItem value="all">全部版本</UiSelectItem>
            <UiSelectItem v-for="line in versions" :key="line" :value="line">v{{ line }}.x</UiSelectItem>
          </UiSelectContent>
        </UiSelect>
        <span class="vertical-rule" />
        <UiButton as-child variant="ghost" size="icon" class="desktop-save" :class="{ 'text-primary': route.path === '/saved' }">
          <NuxtLink to="/saved" title="我的收藏" aria-label="我的收藏"><Bookmark class="size-[19px]" /></NuxtLink>
        </UiButton>
        <UiButton variant="ghost" size="icon" aria-label="切换主题" title="切换主题" @click="theme = theme === 'dark' ? 'light' : 'dark'">
          <Sun v-if="theme === 'dark'" class="size-[20px]" /><Moon v-else class="size-[20px]" />
        </UiButton>
        <UiButton as-child variant="ghost" size="icon" class="github">
          <a href="https://github.com/spring-projects/spring-boot" title="Spring Boot GitHub" aria-label="Spring Boot GitHub" target="_blank" rel="noopener">
            <svg viewBox="0 0 24 24" fill="currentColor" class="size-[20px]" aria-hidden="true"><path d="M12 .6a11.7 11.7 0 0 0-3.7 22.8c.6.1.8-.3.8-.6v-2.2c-3.2.7-3.9-1.4-3.9-1.4-.5-1.3-1.3-1.7-1.3-1.7-1.1-.7.1-.7.1-.7 1.1.1 1.8 1.2 1.8 1.2 1 1.8 2.7 1.3 3.4 1 .1-.8.4-1.3.7-1.6-2.6-.3-5.3-1.3-5.3-5.8 0-1.3.5-2.3 1.2-3.2-.1-.3-.5-1.5.1-3.1 0 0 1-.4 3.2 1.2a11 11 0 0 1 5.9 0C17.2 5 18.2 5.4 18.2 5.4c.6 1.6.2 2.8.1 3.1.7.9 1.2 1.9 1.2 3.2 0 4.5-2.7 5.5-5.3 5.8.4.4.8 1.1.8 2.2v3.1c0 .3.2.7.8.6A11.7 11.7 0 0 0 12 .6Z"/></svg>
          </a>
        </UiButton>
        <UiSheet v-model:open="menu">
          <UiSheetTrigger as-child>
            <UiButton variant="ghost" size="icon" aria-label="打开导航" class="mobile-menu"><Menu class="size-5" /></UiButton>
          </UiSheetTrigger>
          <UiSheetContent side="left" class="p-6">
            <UiSheetTitle>Spring Boot Docs</UiSheetTitle>
            <UiSheetDescription class="sr-only">文档导航</UiSheetDescription>
            <nav class="drawer-nav">
              <NuxtLink v-for="item in [...links, { name: '我的收藏', path: '/saved' }]" :key="item.path" :to="item.path" :class="{ active: active(item.path) }" @click="menu = false">{{ item.name }}</NuxtLink>
            </nav>
          </UiSheetContent>
        </UiSheet>
      </div>
    </div>
  </header>
</template>
