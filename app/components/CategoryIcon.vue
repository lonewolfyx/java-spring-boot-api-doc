<script setup lang="ts">
import { AtSign, Box, Globe, TriangleAlert } from '@lucide/vue'
import type { Category } from '#shared/reference'

defineProps<{ kind: Category | 'changes' }>()
const icons = { annotation: AtSign, java: Box, http: Globe, changes: TriangleAlert }
</script>

<template>
  <component :is="icons[kind]" :class="['category-icon', kind]" :stroke-width="1.9" aria-hidden="true" />
</template>
