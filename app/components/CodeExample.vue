<script setup lang="ts">
import { Check, Copy } from '@lucide/vue'
import { useClipboard } from '@vueuse/core'
defineProps<{ code: string, language: string }>()
const { copy, copied } = useClipboard({ legacy: true })
</script>

<template>
  <div class="code-example panel">
    <div class="code-toolbar">
      <span>{{ language }}</span>
      <UiButton size="sm" variant="ghost" @click="copy(code)">
        <Check v-if="copied" /><Copy v-else />{{ copied ? '已复制' : '复制' }}
      </UiButton>
    </div>
    <pre><code>{{ code }}</code></pre>
  </div>
</template>
