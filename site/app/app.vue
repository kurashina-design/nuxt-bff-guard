<script setup lang="ts">
import { en, ja } from '@nuxt/ui/locale'

const { locale, t } = useI18n()
const localePath = useLocalePath()
const switchLocalePath = useSwitchLocalePath()
const route = useRoute()
const head = useLocaleHead()

const otherLocale = computed(() => (locale.value === 'ja' ? 'en' : 'ja'))
const repository = projectInfo.repository

// GitHub Pages serves every page as a folder and redirects /docs/faq to /docs/faq/,
// so canonical, hreflang and og:url name the address with the trailing slash.
const withSlash = <T,>(url: T) => (typeof url === 'string' && !url.endsWith('/') ? `${url}/` : url)

useHead(() => ({
  htmlAttrs: { lang: head.value.htmlAttrs?.lang },
  link: head.value.link?.map(l => ({ ...l, href: withSlash(l.href) })),
  meta: head.value.meta?.map(m => (m.property === 'og:url' ? { ...m, content: withSlash(m.content) } : m)),
  titleTemplate: (title?: string) => (title && title !== 'Nuxt BFF Guard' ? `${title} · Nuxt BFF Guard` : 'Nuxt BFF Guard'),
}))

const siteOrigin = useRuntimeConfig().public.i18n.baseUrl
useSeoMeta({
  ogType: 'website',
  ogSiteName: 'Nuxt BFF Guard',
  ogImage: () => `${siteOrigin}/${locale.value === 'ja' ? 'og-image-ja.png' : 'og-image.png'}`,
  ogImageWidth: 1200,
  ogImageHeight: 630,
  ogImageAlt: () => `Nuxt BFF Guard — ${t('hero.title')}`,
  twitterCard: 'summary_large_image',
})

const items = computed(() => [
  { label: t('nav.docs'), to: localePath('/docs/getting-started'), active: route.path.includes('/docs/') && !route.path.endsWith('/docs/security-model') },
  { label: t('nav.examples'), to: localePath('/examples'), active: route.path.includes('/examples') },
  { label: t('nav.security'), to: localePath('/docs/security-model'), active: route.path.endsWith('/docs/security-model') },
])

const { docsNavigation, examplesNavigation } = await useSiteNavigation()

const searchNavigation = computed(() => [
  { title: t('nav.docs'), path: '/docs', children: docsNavigation.value },
  { title: t('nav.examples'), path: '/examples', children: examplesNavigation.value.flatMap(group => group.children ?? []) },
])
</script>

<template>
  <UApp :locale="locale === 'ja' ? ja : en">
    <UHeader :to="localePath('/')">
      <template #title>
        <span class="flex items-center gap-2">
          <AppLogo class="size-6" />
          <span>Nuxt BFF Guard</span>
        </span>
      </template>

      <UNavigationMenu :items="items" />

      <template #right>
        <UContentSearchButton
          :collapsed="false"
          class="hidden w-38 lg:flex xl:w-44"
        />
        <UContentSearchButton class="lg:hidden" />
        <UButton
          :to="switchLocalePath(otherLocale)"
          :locale="false"
          :aria-label="t('nav.languageLabel')"
          :lang="otherLocale"
          icon="i-lucide-languages"
          color="neutral"
          variant="ghost"
        >
          <span class="hidden whitespace-nowrap sm:inline">{{ t('nav.language') }}</span>
        </UButton>
        <UColorModeButton />
        <UButton
          :to="repository"
          target="_blank"
          icon="i-simple-icons-github"
          :aria-label="t('nav.github')"
          color="neutral"
          variant="ghost"
          class="hidden sm:inline-flex"
        />
      </template>

      <template #body>
        <UNavigationMenu
          :items="items"
          orientation="vertical"
          class="-mx-2.5"
        />
        <USeparator class="my-4" />
        <UContentNavigation
          :navigation="route.path.includes('/examples') ? examplesNavigation : docsNavigation"
          highlight
          :ui="navigationUi"
        />
      </template>
    </UHeader>

    <ClientOnly>
      <SiteSearch :navigation="searchNavigation" />
    </ClientOnly>

    <UMain>
      <NuxtPage />
    </UMain>

    <SiteFooter />
  </UApp>
</template>
