<script setup lang="ts">
const result = import.meta.server
  ? await $fetch.raw('/api/internal/echo', { ignoreResponseError: true })
  : undefined
</script>

<template>
  <p>SSR status {{ result?.status }}</p>
</template>
