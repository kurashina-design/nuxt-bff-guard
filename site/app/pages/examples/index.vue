<script setup lang="ts">
const { t } = useI18n()
const { data: list } = await useExampleList()

const groups = computed(() => exampleCategories
  .map(category => ({ category, items: (list.value ?? []).filter(e => e.category === category) }))
  .filter(group => group.items.length))

useSeoMeta({
  title: () => t('examples.title'),
  description: () => t('examples.description'),
})
</script>

<template>
  <UContainer>
    <UPageHeader
      :title="t('examples.title')"
      :description="t('examples.description')"
    />
    <UPageBody>
      <section
        v-for="group in groups"
        :id="group.category"
        :key="group.category"
        class="mb-12"
      >
        <h2 class="mb-1 text-xl font-semibold text-highlighted">
          {{ t(`examples.categories.${group.category}`) }}
        </h2>
        <p class="mb-4 text-sm text-muted">
          {{ t(`examples.categoryDescriptions.${group.category}`) }}
        </p>
        <UPageGrid>
          <UPageCard
            v-for="example in group.items"
            :key="example.path"
            :title="example.title"
            :description="example.description"
            :to="example.path"
            variant="outline"
          >
            <template
              v-if="example.uses?.length"
              #footer
            >
              <div class="flex flex-wrap gap-1">
                <UBadge
                  v-for="use in example.uses"
                  :key="use"
                  :label="use"
                  size="sm"
                  color="neutral"
                  variant="subtle"
                  class="font-mono"
                />
              </div>
            </template>
          </UPageCard>
        </UPageGrid>
      </section>
    </UPageBody>
  </UContainer>
</template>
