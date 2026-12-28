<script setup lang="ts">
import { Bookmark } from '@lucide/vue'

const props = defineProps<{ id: string, name: string }>()
const { saved, toggleSave } = useHandbook()
const isSaved = computed(() => saved.value.includes(props.id))
</script>

<template>
  <UiButton
    variant="ghost" size="icon-sm" :aria-pressed="isSaved"
    :title="isSaved ? '取消收藏' : '收藏'" :aria-label="(isSaved ? '取消收藏 ' : '收藏 ') + name"
    class="save-icon" :class="{ marked: isSaved }" @click="toggleSave(id)"
  >
    <Bookmark :fill="isSaved ? 'currentColor' : 'none'" class="size-[17px]" />
  </UiButton>
</template>
