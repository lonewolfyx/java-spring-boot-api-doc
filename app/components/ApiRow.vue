<script setup lang="ts">
import { statusOf, type Summary } from '#shared/reference'

const props = defineProps<{ item: Summary, compact?: boolean, migration?: boolean }>()
const { version } = useHandbook()
const status = computed(() => statusOf(props.item, version.value))
</script>

<template>
  <div class="api-row" :class="{ compact }">
    <NuxtLink :to="'/reference/' + item.id" class="row-link">
      <CategoryIcon :kind="item.kind" class="size-[18px]" />
      <div class="row-info">
        <strong>{{ item.name }}</strong>
        <span>{{ migration && item.change ? item.change : item.description }}</span>
      </div>
      <UiBadge v-if="status" variant="outline" :class="item.removed && version !== '3.5' ? 'removed' : 'deprecated'">{{ status }}</UiBadge>
      <span v-if="!compact" class="row-meta">{{ item.module }} · {{ item.available.map(v => 'v' + v).join(' / ') }}</span>
    </NuxtLink>
    <SaveButton :id="item.id" :name="item.name" />
  </div>
</template>
