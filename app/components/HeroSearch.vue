<script setup lang="ts">
import { Search, X } from '@lucide/vue'
import { useEventListener } from '@vueuse/core'

defineProps<{ label: string, placeholder: string }>()
const search = defineModel<string>({ required: true })
const input = useTemplateRef('input')

function clear() {
  search.value = ''
  input.value?.focus()
}

useEventListener('keydown', (event) => {
  if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented) return
  if (document.querySelector('[role="dialog"]') || document.activeElement?.matches('input, textarea, [contenteditable]')) return
  event.preventDefault()
  input.value?.focus()
})
</script>

<template>
  <div class="hero-search" role="search" :aria-label="label" @click.self="input?.focus()">
    <Search class="size-[21px]" />
    <input ref="input" v-model="search" :aria-label="label" aria-keyshortcuts="/" :placeholder="placeholder" @keydown.esc="clear">
    <button v-if="search" type="button" aria-label="清空" @click="clear"><X class="size-4" /></button>
    <kbd v-else aria-hidden="true">/</kbd>
  </div>
</template>
