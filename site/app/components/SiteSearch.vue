<script setup lang="ts">
import type { ContentNavigationItem } from '@nuxt/content'
import type { ContentSearchFile } from '@nuxt/ui'

defineProps<{ navigation: ContentNavigationItem[] }>()

const { locale, t } = useI18n()
const { open } = useContentSearch()

// The index is a static file, fetched only when a reader first opens the search in that language.
const indexes = ref<Record<string, ContentSearchFile[]>>({})
const loading = ref(false)

// A search for several words finds only the sections that contain all of them.
const fuse = { fuseOptions: { tokenMatch: 'all' as const } }

watch([open, locale], async ([isOpen, lang]) => {
  if (!isOpen || indexes.value[lang])
    return
  loading.value = true
  try {
    indexes.value[lang] = await $fetch<ContentSearchFile[]>(`/search/${lang}.json`)
  }
  catch (error) {
    // Opening the search again retries.
    console.error('The search index could not be loaded.', error)
  }
  finally {
    loading.value = false
  }
})
</script>

<template>
  <UContentSearch
    :files="indexes[locale] ?? []"
    :navigation="navigation"
    :loading="loading"
    :fuse="fuse"
    :placeholder="t('nav.searchPlaceholder')"
    :color-mode="false"
  />
</template>
