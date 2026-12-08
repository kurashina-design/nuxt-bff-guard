<script setup lang="ts">
// The short version of docs/security-model: guarantees on the left, gaps on the right.
const { t } = useI18n()
const localePath = useLocalePath()

const protects = ['anon', 'csrf', 'crossSite', 'forgotten']
const gaps = ['self', 'forged', 'records', 'abuse']
</script>

<template>
  <div class="space-y-6">
    <div class="grid gap-4 md:grid-cols-2">
      <section class="rounded-lg border border-success/40 bg-success/5 p-5">
        <h3 class="mb-3 flex items-center gap-2 font-semibold text-highlighted">
          <UIcon
            name="i-lucide-shield-check"
            class="size-5 text-success"
            aria-hidden="true"
          />
          {{ t('securitySummary.protects') }}
        </h3>
        <ul class="space-y-2.5">
          <li
            v-for="key in protects"
            :key="key"
            class="flex items-start gap-2 text-sm text-toned"
          >
            <UIcon
              name="i-lucide-check"
              class="mt-0.5 size-4 shrink-0 text-success"
              aria-hidden="true"
            />
            {{ t(`securitySummary.yes.${key}`) }}
          </li>
        </ul>
      </section>
      <section class="rounded-lg border border-default bg-default p-5">
        <h3 class="mb-3 flex items-center gap-2 font-semibold text-highlighted">
          <UIcon
            name="i-lucide-shield-off"
            class="size-5 text-muted"
            aria-hidden="true"
          />
          {{ t('securitySummary.notCovered') }}
        </h3>
        <ul class="space-y-2.5">
          <li
            v-for="key in gaps"
            :key="key"
            class="flex items-start gap-2 text-sm text-toned"
          >
            <UIcon
              name="i-lucide-minus"
              class="mt-0.5 size-4 shrink-0 text-muted"
              aria-hidden="true"
            />
            {{ t(`securitySummary.no.${key}`) }}
          </li>
        </ul>
      </section>
    </div>
    <div class="flex justify-center">
      <UButton
        :label="t('securitySummary.link')"
        :to="localePath('/docs/security-model')"
        trailing-icon="i-lucide-arrow-right"
        color="neutral"
        variant="outline"
      />
    </div>
  </div>
</template>
