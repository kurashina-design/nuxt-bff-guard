<script setup lang="ts">
// Providers with a worked example in content/*/examples, plus the generic case.
const { t } = useI18n()
const localePath = useLocalePath()

const providers = [
  { name: 'nuxt-auth-utils', uses: 'nuxt-auth-utils', icon: 'i-simple-icons-nuxt', slug: 'nuxt-auth-utils' },
  { name: 'Auth.js', uses: '@sidebase/nuxt-auth', icon: 'i-lucide-key-round', slug: 'sidebase-nuxt-auth' },
  { name: 'Supabase Auth', uses: '@nuxtjs/supabase', icon: 'i-simple-icons-supabase', slug: 'supabase' },
  { name: 'Clerk', uses: '@clerk/nuxt', icon: 'i-simple-icons-clerk', slug: 'clerk' },
  { name: 'Firebase Authentication', uses: 'firebase-admin', icon: 'i-simple-icons-firebase', slug: 'firebase' },
  { name: 'JWT / OIDC', uses: 'jose', icon: 'i-simple-icons-jsonwebtokens', slug: 'jwt-jose' },
]
</script>

<template>
  <div class="space-y-6">
    <UPageGrid class="lg:grid-cols-4">
      <UPageCard
        v-for="provider in providers"
        :key="provider.slug"
        :title="provider.name"
        :icon="provider.icon"
        :to="localePath(`/examples/${provider.slug}`)"
        variant="outline"
      >
        <template #description>
          <span class="font-mono text-xs">{{ provider.uses }}</span>
        </template>
        <template #footer>
          <UBadge
            :label="t('integrations.recipe')"
            color="primary"
            variant="subtle"
            size="sm"
          />
        </template>
      </UPageCard>
      <UPageCard
        :title="t('integrations.custom.title')"
        :description="t('integrations.custom.description')"
        icon="i-lucide-puzzle"
        :to="localePath('/docs/verify-user')"
        variant="subtle"
        class="lg:col-span-2"
      />
    </UPageGrid>
    <p class="flex items-start gap-2 text-sm text-muted">
      <UIcon
        name="i-lucide-info"
        class="mt-0.5 size-4 shrink-0"
        aria-hidden="true"
      />
      {{ t('integrations.note') }}
    </p>
  </div>
</template>
