<script setup lang="ts">
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, ChevronRight, Download, Menu } from '@lucide/vue'
import { chapters, mode, stages } from '~/data/practice'

const route = useRoute()
const index = chapters.findIndex(ch => ch.id === route.params.id)
const chapter = chapters[index]
if (!chapter) throw createError({ statusCode: 404, statusMessage: 'Chapter not found' })
useSeoMeta({ title: chapter.title + ' · 微服务实践', description: chapter.goal })
const prev = chapters[index - 1]
const next = chapters[index + 1]
const open = shallowRef(false)
const { checked, completed, toggle } = usePractice()
const sidebar = useTemplateRef('sidebar')
onMounted(() => {
  const current = sidebar.value?.querySelector<HTMLElement>('.active')
  if (current && sidebar.value && current.offsetTop + current.offsetHeight > sidebar.value.clientHeight) {
    sidebar.value.scrollTop = current.offsetTop - 125
  }
})
</script>

<template>
  <main class="frame doc-layout course-layout">
    <aside ref="sidebar" class="side chapter-nav">
      <NuxtLink class="back" to="/microservices"><ArrowLeft class="size-4" />学习路径</NuxtLink>
      <template v-for="stage in stages" :key="stage.title">
        <h3>{{ stage.title }}</h3>
        <NuxtLink v-for="item in stage.chapters" :key="item.id" :to="'/microservices/' + item.id" :class="{ active: item.id === chapter.id }">
          <Check v-if="completed.includes(item.id)" class="size-3 text-primary" />{{ item.title }}
        </NuxtLink>
      </template>
    </aside>
    <article class="doc lesson">
      <div class="breadcrumbs">
        <NuxtLink to="/microservices">微服务实践</NuxtLink>
        <ChevronRight />第 {{ index + 1 }} / {{ chapters.length }} 章
        <UiBadge variant="secondary">{{ mode(chapter.id) }}</UiBadge>
        <UiSheet v-model:open="open">
          <UiSheetTrigger as-child><UiButton variant="ghost" size="sm" class="toc-menu"><Menu />章节</UiButton></UiSheetTrigger>
          <UiSheetContent side="left" class="side drawer p-6">
            <UiSheetTitle>微服务实践</UiSheetTitle>
            <UiSheetDescription class="sr-only">全部章节</UiSheetDescription>
            <NuxtLink v-for="item in chapters" :key="item.id" :to="'/microservices/' + item.id" :class="{ active: item.id === chapter.id }" @click="open = false">{{ item.title }}</NuxtLink>
          </UiSheetContent>
        </UiSheet>
      </div>
      <h1>{{ chapter.title }}</h1>
      <p>{{ chapter.goal }}</p>
      <div class="flex flex-wrap items-center gap-x-5">
        <a href="/checkout.zip" class="download" download><Download class="size-4" />下载示例工程</a>
        <a v-if="chapter.sourceFile" class="download hover:underline" href="#source">查看源码</a>
        <NuxtLink v-if="['sentinel', 'rocketmq', 'seata'].includes(chapter.id)" class="download hover:underline" to="/microservices/compose">一键启动<ArrowRight class="size-4" /></NuxtLink>
      </div>
      <section v-for="(section, i) in chapter.sections" :id="'part-' + i" :key="section.title">
        <h2>{{ section.title }}</h2>
        <p>{{ section.text }}</p>
        <CodeExample v-if="section.code" :code="section.code" :language="section.lang || 'Shell'" />
        <p v-if="section.note" class="lesson-note">{{ section.note }}</p>
      </section>
      <ExampleSource v-if="chapter.sourceFile" :initial="chapter.sourceFile" />
      <section id="verify">
        <h2>本章验收</h2>
        <div class="panel checks">
          <label v-for="(check, i) in chapter.checks" :key="i">
            <input type="checkbox" :checked="checked.includes(chapter.id + i)" @change="toggle(chapter.id + i)">
            {{ check }}
          </label>
        </div>
      </section>
      <div class="crosslinks">
        <a v-for="[name, url] in chapter.sources" :key="url" :href="url" target="_blank" rel="noopener">{{ name }} <ArrowUpRight /></a>
      </div>
      <nav class="course-nav">
        <NuxtLink v-if="prev" :to="'/microservices/' + prev.id"><ArrowLeft />上一章</NuxtLink>
        <NuxtLink :to="next ? '/microservices/' + next.id : '/microservices'">{{ next?.title || '回到学习路径' }}<ArrowRight /></NuxtLink>
      </nav>
    </article>
    <aside class="side toc">
      <h3>本页目录</h3>
      <a v-for="(section, i) in chapter.sections" :key="i" :href="'#part-' + i">{{ section.title }}</a>
      <a v-if="chapter.sourceFile" href="#source">示例源码</a>
      <a href="#verify">本章验收</a>
    </aside>
  </main>
</template>
