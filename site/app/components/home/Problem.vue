<script setup lang="ts">
// Common assumptions about Nuxt server routes, each paired with what actually happens.
const { t } = useI18n()

const items = [
  { key: 'pages', icon: 'i-lucide-lock' },
  { key: 'cors', icon: 'i-lucide-globe-lock' },
  { key: 'ssr', icon: 'i-lucide-server' },
  { key: 'manual', icon: 'i-lucide-copy' },
]
const examples = [
  { key: 'mail', icon: 'i-lucide-mail-warning' },
  { key: 'paid', icon: 'i-lucide-receipt' },
  { key: 'csrf', icon: 'i-lucide-shield-alert' },
]
</script>

<template>
  <div class="space-y-10">
    <ul class="grid gap-4 md:grid-cols-2">
      <li
        v-for="item in items"
        :key="item.key"
        class="rounded-lg border border-default bg-default p-5"
      >
        <div class="flex items-start gap-3">
          <UIcon
            :name="item.icon"
            class="mt-0.5 size-5 shrink-0 text-muted"
            aria-hidden="true"
          />
          <div class="min-w-0 space-y-3">
            <p>
              <span class="block text-xs font-medium uppercase tracking-wide text-dimmed">{{ t('problem.assumption') }}</span>
              <span class="font-medium text-highlighted">{{ t(`problem.items.${item.key}.assumption`) }}</span>
            </p>
            <p>
              <span class="block text-xs font-medium uppercase tracking-wide text-primary">{{ t('problem.reality') }}</span>
              <span class="text-sm text-toned">{{ t(`problem.items.${item.key}.reality`) }}</span>
            </p>
          </div>
        </div>
      </li>
    </ul>

    <div class="rounded-lg border border-warning/40 bg-warning/5 p-5">
      <h3 class="mb-3 text-sm font-semibold text-highlighted">
        {{ t('problem.examplesTitle') }}
      </h3>
      <ul class="grid gap-3 md:grid-cols-3">
        <li
          v-for="example in examples"
          :key="example.key"
          class="flex items-start gap-2 text-sm text-toned"
        >
          <UIcon
            :name="example.icon"
            class="mt-0.5 size-4 shrink-0 text-warning"
            aria-hidden="true"
          />
          <span>{{ t(`problem.examples.${example.key}`) }}</span>
        </li>
      </ul>
    </div>
  </div>
</template>
