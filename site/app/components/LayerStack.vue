<script setup lang="ts">
// The layers a request passes through, outermost first, and which tool owns each one.
const { t } = useI18n()

const layers = computed(() => [
  { key: 'edge', icon: 'i-lucide-globe' },
  { key: 'middleware', icon: 'i-lucide-layers' },
  { key: 'security', icon: 'i-lucide-shield-half' },
  { key: 'guard', icon: 'i-lucide-shield-check', highlight: true },
  { key: 'handler', icon: 'i-lucide-square-function' },
].map(layer => ({
  ...layer,
  title: t(`layers.${layer.key}.title`),
  owner: t(`layers.${layer.key}.owner`),
  description: t(`layers.${layer.key}.description`),
})))
</script>

<template>
  <ol class="mx-auto max-w-3xl space-y-2">
    <li
      v-for="(layer, index) in layers"
      :key="layer.key"
    >
      <div
        :class="[
          'flex gap-4 rounded-lg border p-4',
          layer.highlight ? 'border-primary bg-primary/5 ring-1 ring-primary/30' : 'border-default bg-default',
        ]"
      >
        <UIcon
          :name="layer.icon"
          :class="['mt-0.5 size-6 shrink-0', layer.highlight ? 'text-primary' : 'text-muted']"
        />
        <div class="min-w-0">
          <p class="flex flex-wrap items-baseline gap-x-2 font-medium text-highlighted">
            {{ layer.title }}
            <span class="text-xs font-normal text-muted">{{ layer.owner }}</span>
          </p>
          <p class="mt-1 text-sm text-muted">
            {{ layer.description }}
          </p>
        </div>
      </div>
      <div
        v-if="index < layers.length - 1"
        class="flex justify-center py-1 text-dimmed"
        aria-hidden="true"
      >
        <UIcon
          name="i-lucide-arrow-down"
          class="size-4"
        />
      </div>
    </li>
  </ol>
</template>
