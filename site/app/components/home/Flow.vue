<script setup lang="ts">
// Before / after diagram built from plain HTML so the labels are translated and it reflows on small screens.
const { t } = useI18n()

const beforeRoutes = [
  { path: '/api/orders', checked: true },
  { path: '/api/profile', checked: true },
  { path: '/api/export', checked: false },
  { path: '/api/contact', checked: false },
]
const afterRoutes = ['/api/orders', '/api/profile', '/api/contact']
const guardSteps = [
  { key: 'verify', icon: 'i-lucide-user-check' },
  { key: 'origin', icon: 'i-lucide-shield-check' },
  { key: 'cache', icon: 'i-lucide-database-zap' },
]
const outcomes = [
  { key: 'ok', pass: true },
  { key: 'bearer', pass: true },
  { key: 'anon', pass: false },
  { key: 'csrf', pass: false },
]
</script>

<template>
  <div class="grid gap-6 lg:grid-cols-2">
    <!-- Before -->
    <figure class="flex flex-col rounded-xl border border-default bg-default p-5">
      <figcaption class="mb-4 flex items-center gap-2 text-sm font-semibold text-highlighted">
        <UIcon
          name="i-lucide-circle-dashed"
          class="size-4 text-muted"
          aria-hidden="true"
        />
        {{ t('flow.before') }}
      </figcaption>
      <div class="rounded-md border border-dashed border-default px-3 py-2 text-center text-xs text-muted">
        {{ t('flow.callers') }}
      </div>
      <UIcon
        name="i-lucide-arrow-down"
        class="mx-auto my-2 size-4 text-dimmed"
        aria-hidden="true"
      />
      <ul class="space-y-2">
        <li
          v-for="route in beforeRoutes"
          :key="route.path"
          :class="[
            'flex items-center justify-between gap-3 rounded-md border px-3 py-2',
            route.checked ? 'border-default' : 'border-error/50 bg-error/5',
          ]"
        >
          <code class="text-sm">{{ route.path }}</code>
          <span
            :class="['flex shrink-0 items-center gap-1 text-xs', route.checked ? 'text-muted' : 'font-medium text-error']"
          >
            <UIcon
              :name="route.checked ? 'i-lucide-check' : 'i-lucide-x'"
              class="size-3.5"
              aria-hidden="true"
            />
            {{ route.checked ? t('flow.manualCheck') : t('flow.forgotCheck') }}
          </span>
        </li>
      </ul>
      <p class="mt-4 text-sm text-muted">
        {{ t('flow.beforeNote') }}
      </p>
    </figure>

    <!-- After -->
    <figure class="flex flex-col rounded-xl border border-primary/40 bg-default p-5 ring-1 ring-primary/20">
      <figcaption class="mb-4 flex items-center gap-2 text-sm font-semibold text-highlighted">
        <UIcon
          name="i-lucide-shield-check"
          class="size-4 text-primary"
          aria-hidden="true"
        />
        {{ t('flow.after') }}
      </figcaption>
      <div class="rounded-md border border-dashed border-default px-3 py-2 text-center text-xs text-muted">
        {{ t('flow.callers') }}
      </div>
      <UIcon
        name="i-lucide-arrow-down"
        class="mx-auto my-2 size-4 text-dimmed"
        aria-hidden="true"
      />
      <div class="rounded-md border border-primary/50 bg-primary/5 p-3">
        <p class="mb-2 font-mono text-sm font-semibold text-primary">
          {{ t('flow.guard') }}
        </p>
        <ul class="space-y-1.5">
          <li
            v-for="step in guardSteps"
            :key="step.key"
            class="flex items-start gap-2 text-xs text-toned"
          >
            <UIcon
              :name="step.icon"
              class="mt-px size-3.5 shrink-0 text-primary"
              aria-hidden="true"
            />
            {{ t(`flow.guardSteps.${step.key}`) }}
          </li>
        </ul>
      </div>
      <UIcon
        name="i-lucide-arrow-down"
        class="mx-auto my-2 size-4 text-dimmed"
        aria-hidden="true"
      />
      <p class="mb-2 text-center text-xs text-muted">
        {{ t('flow.handlerRuns') }}
      </p>
      <ul class="flex flex-wrap gap-2">
        <li
          v-for="path in afterRoutes"
          :key="path"
          class="rounded-md border border-default px-2.5 py-1"
        >
          <code class="text-sm">{{ path }}</code>
        </li>
      </ul>
      <p class="mt-3 flex items-start gap-2 rounded-md border border-error/50 bg-error/5 px-3 py-2 text-xs text-error">
        <UIcon
          name="i-lucide-hammer"
          class="mt-px size-3.5 shrink-0"
          aria-hidden="true"
        />
        <span><code>/api/export</code> — {{ t('flow.buildFails') }}</span>
      </p>
      <ul class="mt-4 grid gap-1.5 sm:grid-cols-2">
        <li
          v-for="outcome in outcomes"
          :key="outcome.key"
          class="flex items-start gap-1.5 text-xs"
        >
          <UIcon
            :name="outcome.pass ? 'i-lucide-circle-check' : 'i-lucide-circle-x'"
            :class="['mt-px size-3.5 shrink-0', outcome.pass ? 'text-success' : 'text-error']"
            aria-hidden="true"
          />
          <span class="sr-only">{{ t(outcome.pass ? 'simulator.state.pass' : 'simulator.state.deny') }}:</span>
          <span class="text-toned">{{ t(`flow.outcomes.${outcome.key}`) }}</span>
        </li>
      </ul>
      <p class="mt-4 text-sm text-muted">
        {{ t('flow.afterNote') }}
      </p>
    </figure>
  </div>
</template>
