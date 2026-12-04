<script setup lang="ts">
const route = useRoute()
const { t } = useI18n()
const { docs } = useCollections()
const path = computed(() => route.path.replace(/\/$/, ''))

const { data: page } = await useAsyncData(
  () => `page-${path.value}`,
  () => queryCollection(docs.value).path(path.value).first(),
)
if (!page.value) {
  throw createError({ statusCode: 404, statusMessage: t('notFound'), fatal: true })
}

const { data: surround } = await useAsyncData(
  () => `surround-${path.value}`,
  () => queryCollectionItemSurroundings(docs.value, path.value, { fields: ['description'] }),
)

const { docsNavigation } = await useSiteNavigation()

useSeoMeta({
  title: () => page.value?.title,
  description: () => page.value?.description,
  ogTitle: () => page.value?.title,
  ogDescription: () => page.value?.description,
})
</script>

<template>
  <UContainer v-if="page">
    <UPage>
      <template #left>
        <UPageAside>
          <UContentNavigation
            :navigation="docsNavigation"
            highlight
            :ui="navigationUi"
          />
        </UPageAside>
      </template>

      <UPageHeader
        :title="page.title"
        :description="page.description"
      />

      <UPageBody>
        <ContentRenderer :value="page" />
        <USeparator />
        <UContentSurround :surround="surround ?? []" />
      </UPageBody>

      <template
        v-if="page.body?.toc?.links?.length"
        #right
      >
        <UContentToc
          :title="t('docs.toc')"
          :links="page.body.toc.links"
        />
      </template>
    </UPage>
  </UContainer>
</template>
