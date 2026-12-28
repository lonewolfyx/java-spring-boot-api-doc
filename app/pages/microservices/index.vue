<script setup lang="ts">
import { ArrowRight, Check, ChevronRight, Download } from '@lucide/vue'
import { stages, chapters, matchChapters, mode } from '~/data/practice'

useSeoMeta({ title: '微服务最佳实践', description: '使用 Spring Cloud Alibaba 构建订单和库存服务，用 Docker Compose 实操 Nacos、Sentinel、RocketMQ 和 Seata。' })
const { completed, next, checked } = usePractice()
const search = shallowRef('')
const topics = [['Nacos', 'discovery'], ['Sentinel', 'sentinel'], ['RocketMQ', 'rocketmq'], ['Seata', 'seata']]
const matched = computed(() => matchChapters(search.value))
</script>

<template>
  <main>
    <DocsHero description="用 Spring Cloud Alibaba 走完服务拆分、故障演练和上线交付">
      <template #title>微服务<span>最佳实践</span></template>
      <HeroSearch v-model="search" label="搜索课程" placeholder="搜索章节、组件或问题…" />
      <div class="hot course-topics">
        <span>热门组件</span>
        <NuxtLink v-for="[name, id] in topics" :key="id" :to="'/microservices/' + id">{{ name }}</NuxtLink>
      </div>
    </DocsHero>
    <div class="frame">
      <div class="course-overview">
        <div>
          <h2>学习路径</h2>
          <p>已完成 {{ completed.length }} / {{ chapters.length }} 章</p>
          <progress :value="completed.length" :max="chapters.length" aria-label="学习进度" />
        </div>
        <div class="course-actions">
          <UiButton as-child>
            <NuxtLink :to="'/microservices/' + (next?.id || chapters[0]!.id)">{{ !next ? '回顾课程' : checked.length ? '继续学习' : '从头开始' }}<ArrowRight /></NuxtLink>
          </UiButton>
          <UiButton as-child variant="outline"><a href="/checkout.zip" download><Download />下载示例工程</a></UiButton>
        </div>
      </div>
      <p class="course-intro">想先跑通示例？用 <NuxtLink class="text-primary hover:underline" to="/microservices/compose">Docker Compose 一键启动</NuxtLink>，验证服务发现、限流、消息投递和跨库回滚。</p>
      <div v-if="search.trim()" class="panel">
        <NuxtLink v-for="chapter in matched" :key="chapter.id" :to="'/microservices/' + chapter.id" class="lesson-link">
          <div><strong>{{ chapter.title }}</strong><p>{{ chapter.goal }}</p></div><ChevronRight />
        </NuxtLink>
        <p v-if="!matched.length" class="empty">没有匹配章节，试试 Nacos、库存或回滚。</p>
      </div>
      <div v-else class="stage-grid">
        <section v-for="(stage, index) in stages" :key="stage.title" class="panel stage">
          <h3><span>阶段 {{ index + 1 }}</span>{{ stage.title }}</h3>
          <NuxtLink v-for="chapter in stage.chapters" :key="chapter.id" :to="'/microservices/' + chapter.id" class="lesson-link">
            <span v-if="completed.includes(chapter.id)" aria-label="已完成" class="text-primary"><Check class="size-4" /></span>
            <span v-else class="seq">{{ String(chapters.indexOf(chapter) + 1).padStart(2, '0') }}</span>
            <strong>{{ chapter.title }}</strong><small>{{ mode(chapter.id) }}</small><ChevronRight />
          </NuxtLink>
        </section>
      </div>
    </div>
  </main>
</template>
