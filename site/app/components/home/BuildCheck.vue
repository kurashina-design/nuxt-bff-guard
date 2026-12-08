<script setup lang="ts">
// The message below is the exact text thrown by src/route-audit.ts.
const { t } = useI18n()
const localePath = useLocalePath()

const forgotten = `export default defineEventHandler(async () => {
  return await exportAllOrders()
})`

const output = `[bffGuard] Route coverage check failed. Import defineBffHandler from #bff-guard and call it in the default export:
  - server/api/export.get.ts`

const points = [
  { key: 'people', icon: 'i-lucide-users' },
  { key: 'team', icon: 'i-lucide-git-merge' },
  { key: 'early', icon: 'i-lucide-timer' },
  { key: 'explicit', icon: 'i-lucide-eye' },
]
</script>

<template>
  <div class="space-y-8">
    <div class="grid gap-4 lg:grid-cols-2">
      <div class="min-w-0">
        <p class="mb-2 text-sm font-medium text-highlighted">
          {{ t('build.forgotten') }}
        </p>
        <CodeBlock
          filename="server/api/export.get.ts"
          :code="forgotten"
        />
      </div>
      <div class="min-w-0">
        <p class="mb-2 text-sm font-medium text-highlighted">
          <code>{{ t('build.output') }}</code>
        </p>
        <div class="overflow-hidden rounded-lg border border-error/40 bg-error/5">
          <pre class="overflow-x-auto whitespace-pre-wrap p-4 text-[13px] leading-relaxed text-error"><code>{{ output }}</code></pre>
        </div>
      </div>
    </div>

    <ul class="grid gap-4 sm:grid-cols-2">
      <li
        v-for="point in points"
        :key="point.key"
        class="flex items-start gap-3"
      >
        <UIcon
          :name="point.icon"
          class="mt-0.5 size-5 shrink-0 text-primary"
          aria-hidden="true"
        />
        <span class="text-sm text-toned">{{ t(`build.points.${point.key}`) }}</span>
      </li>
    </ul>

    <div class="flex flex-col gap-3 rounded-lg border border-default p-4 sm:flex-row sm:items-center sm:justify-between">
      <p class="flex items-start gap-2 text-sm text-muted">
        <UIcon
          name="i-lucide-info"
          class="mt-0.5 size-4 shrink-0"
          aria-hidden="true"
        />
        {{ t('build.limits') }}
      </p>
      <UButton
        :label="t('build.link')"
        :to="localePath('/docs/route-coverage')"
        trailing-icon="i-lucide-arrow-right"
        color="neutral"
        variant="outline"
        class="shrink-0"
      />
    </div>
  </div>
</template>
