<script setup lang="ts">
import { Files } from '@lucide/vue'

const props = defineProps<{ initial: string }>()
const { data, error } = await useFetch('/api/checkout')
const files = computed(() => Object.keys(data.value ?? {}).sort())
const selected = shallowRef(files.value.find(path => path === props.initial || path.endsWith('/' + props.initial)) ?? 'pom.xml')
const code = computed(() => data.value?.[selected.value])
</script>

<template>
  <section id="source" class="example-source">
    <h2>逐文件查看示例工程</h2>
    <p>选择文件，按完整路径保存到 checkout 目录。在线代码与下载包使用同一份源码。</p>
    <p v-if="error">暂时无法加载工程文件。</p>
    <template v-else>
      <UiSelect v-model="selected">
        <UiSelectTrigger aria-label="选择工程文件" class="w-full min-w-0 bg-background">
          <Files class="size-4" /><span class="min-w-0 flex-1 truncate text-left">{{ selected }}</span>
        </UiSelectTrigger>
        <UiSelectContent class="max-h-[45vh] max-w-[calc(100vw-32px)]">
          <UiSelectItem v-for="file in files" :key="file" :value="file" class="break-all">
            {{ file }}
          </UiSelectItem>
        </UiSelectContent>
      </UiSelect>
      <CodeExample v-if="code" :code="code" :language="selected.split('/').at(-1)!" />
    </template>
  </section>
</template>
