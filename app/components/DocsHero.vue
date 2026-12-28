<script setup lang="ts">
defineProps<{ description: string }>()
</script>

<template>
  <section class="hero">
    <div class="frame hero-inner">
      <h1><slot name="title" /></h1>
      <p>{{ description }}</p>
      <slot />
    </div>
  </section>
</template>
