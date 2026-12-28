<script setup lang="ts">
import { ArrowRight, ArrowUpRight, BookOpen, ChevronRight, Network, Search, Zap } from '@lucide/vue'
import { guides } from '~/data/guides'

useSeoMeta({ title: 'Spring Boot API 参考手册', description: '中文检索 Spring Boot 3.5 和 4.0 的注解、Java API、Actuator HTTP 接口与弃用信息。' })
const { searchOpen, version } = useHandbook()
const categories = [
  { kind: 'annotation', name: '注解索引', description: '查阅注解用法、属性与示例', path: '/api-index?kind=annotation' },
  { kind: 'java', name: 'Java API', description: '浏览核心类、接口与方法', path: '/api-index?kind=java' },
  { kind: 'http', name: 'HTTP 接口', description: '探索 Actuator 管理端点', path: '/api-index?kind=http' },
  { kind: 'changes', name: '弃用与迁移', description: '查看弃用 API 与替代方案', path: '/migration' },
] as const
const popular = [
  ['@RestController', 'restcontroller'],
  ['@Transactional', 'transactional'],
  ['SpringApplication.run', 'springapplication.run'],
  ['health', 'get-health'],
]
const ids = 'springbootapplication,restcontroller,requestmapping,springapplication.run,get-health,transactional'
const { data } = await useFetch('/api/reference', { query: { ids, version } })
</script>

<template>
  <main>
    <DocsHero description="快速查阅 Spring Boot 3.x 与 4.x 的注解、类、方法和 HTTP 接口">
      <template #title>Spring Boot <span>API 参考手册</span></template>
      <button type="button" class="hero-search" aria-label="搜索 API" @click="searchOpen = true">
        <Search class="size-[21px]" /><span>搜索注解、类、方法或接口路径…</span><kbd>⌘ K</kbd>
      </button>
      <div class="hot api-topics">
        <span>热门搜索</span>
        <NuxtLink v-for="[name, id] in popular" :key="id" :to="'/reference/' + id">{{ name }}</NuxtLink>
      </div>
    </DocsHero>
    <div class="frame home-body">
      <section aria-label="快速入口" class="quick-links">
        <NuxtLink v-for="item in categories" :key="item.kind" :to="item.path" class="quick-link panel" :class="item.kind">
          <div class="category-tile"><CategoryIcon :kind="item.kind" /></div>
          <ArrowUpRight class="go-icon" />
          <h2>{{ item.name }}</h2>
          <p>{{ item.description }}</p>
        </NuxtLink>
      </section>
      <div class="home-sections">
        <section>
          <div class="section-title">
            <h2><Zap />常用 API</h2>
            <NuxtLink to="/api-index">查看全部 <ArrowRight /></NuxtLink>
          </div>
          <div class="panel">
            <ApiRow v-for="item in data?.items" :key="item.id" :item="item" compact />
          </div>
        </section>
        <section>
          <div class="section-title">
            <h2><BookOpen />场景指南</h2>
            <NuxtLink to="/guides">查看全部 <ArrowRight /></NuxtLink>
          </div>
          <div class="panel">
            <NuxtLink to="/microservices" class="guide-row">
              <Network />从零搭建微服务体系<ChevronRight class="chevron" />
            </NuxtLink>
            <NuxtLink v-for="guide in guides.slice(0, 5)" :key="guide.id" :to="'/guides/' + guide.id" class="guide-row">
              <component :is="guide.icon" />{{ guide.title }}<ChevronRight class="chevron" />
            </NuxtLink>
          </div>
        </section>
      </div>
    </div>
  </main>
</template>
