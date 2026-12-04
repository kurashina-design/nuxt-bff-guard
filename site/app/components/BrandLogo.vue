<script setup lang="ts">
// The official Kurashina Design logo files, used unchanged. The dark
// version is for light backgrounds and the white version for dark ones.
const base = useRuntimeConfig().app.baseURL
</script>

<template>
  <span class="inline-flex">
    <img
      :src="`${base}brand/kurashina-design-logo.svg`"
      alt="Kurashina Design"
      class="h-full w-auto dark:hidden"
    >
    <img
      :src="`${base}brand/kurashina-design-logo-white.svg`"
      alt="Kurashina Design"
      class="hidden h-full w-auto dark:block"
    >
  </span>
</template>
