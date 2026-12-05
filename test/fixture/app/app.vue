<script setup lang="ts">
// Plain $fetch during SSR: no request headers are forwarded.
const result = import.meta.server
  ? await $fetch.raw('/api/upstream', { ignoreResponseError: true })
  : undefined

// useFetch and useRequestFetch forward the page request's headers during SSR.
const { error: visitorError } = await useFetch('/api/contact', { server: true, lazy: false })
const visitorStatus = import.meta.server ? (visitorError.value?.statusCode ?? 200) : undefined
</script>

<template>
  <p>SSR status {{ result?.status }}</p>
  <p>SSR visitor status {{ visitorStatus }}</p>
</template>
