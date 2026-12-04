<script setup lang="ts">
import type { NuxtError } from '#app'

const props = defineProps<{ error: NuxtError }>()
const { t } = useI18n()
const localePath = useLocalePath()

useSeoMeta({ title: () => (props.error.statusCode === 404 ? t('notFound') : String(props.error.statusCode)) })
</script>

<template>
  <UApp>
    <UError
      :error="{ statusCode: error.statusCode, statusMessage: error.statusCode === 404 ? t('notFound') : error.statusMessage }"
      :clear="{ label: 'Nuxt BFF Guard', to: localePath('/') }"
    />
  </UApp>
</template>
