<script setup lang="ts">
const { t } = useI18n()
const localePath = useLocalePath()

const columns = computed(() => [
  {
    title: t('footer.read'),
    links: [
      { label: t('footer.gettingStarted'), to: localePath('/docs/getting-started') },
      { label: t('nav.security'), to: localePath('/docs/security-model') },
      { label: t('nav.examples'), to: localePath('/examples') },
    ],
  },
  {
    title: t('footer.install'),
    links: [
      { label: t('project.links.npm'), to: projectInfo.links.npm },
      { label: t('project.links.changelog'), to: projectInfo.links.changelog },
    ],
  },
  {
    title: t('footer.connect'),
    links: [
      { label: t('project.links.github'), to: projectInfo.links.github },
      { label: t('project.links.issues'), to: projectInfo.links.issues },
      { label: t('project.links.security'), to: projectInfo.links.security },
      { label: t('project.links.contributing'), to: projectInfo.links.contributing },
    ],
  },
])
</script>

<template>
  <footer class="border-t border-default text-sm text-muted">
    <UContainer class="py-12">
      <div class="grid items-center gap-10 lg:grid-cols-2">
        <div>
          <ULink
            to="https://github.com/kurashina-design"
            target="_blank"
            class="flex h-5 w-fit items-center"
          >
            <BrandLogo class="h-6" />
          </ULink>
          <p class="mt-1 text-balance text-xs text-toned [word-break:auto-phrase]">
            {{ t('footer.about') }}
          </p>
        </div>

        <nav
          :aria-label="t('footer.label')"
          class="grid grid-cols-3 gap-4 sm:gap-8"
        >
          <div
            v-for="column in columns"
            :key="column.title"
          >
            <p class="font-medium text-highlighted">
              {{ column.title }}
            </p>
            <ul class="mt-3 space-y-2">
              <li
                v-for="link in column.links"
                :key="link.to"
              >
                <ULink
                  :to="link.to"
                  :target="link.to.startsWith('https:') ? '_blank' : undefined"
                >{{ link.label }}</ULink>
              </li>
            </ul>
          </div>
        </nav>
      </div>

      <div class="mt-10 flex flex-col items-start gap-2 text-xs">
        <PoweredByNuxt />
        <p>{{ t('footer.copyright') }}</p>
      </div>
    </UContainer>
  </footer>
</template>
