<script setup lang="ts">
const { t } = useI18n()
const localePath = useLocalePath()

useSeoMeta({
  title: 'Nuxt BFF Guard',
  description: () => t('hero.description'),
  ogTitle: () => `Nuxt BFF Guard — ${t('hero.title')}`,
  ogDescription: () => t('hero.description'),
})

const points = [
  { key: 'policy', icon: 'i-lucide-shield-check' },
  { key: 'auth', icon: 'i-lucide-key-round' },
  { key: 'build', icon: 'i-lucide-hammer' },
]

const heroCode = `import { defineBffHandler } from '#bff-guard'

export default defineBffHandler(async (event) => {
  return await listOrdersForUser(event)
})`

const features = computed(() =>
  [
    ['user', 'i-lucide-user-check'],
    ['visitor', 'i-lucide-building-2'],
    ['public', 'i-lucide-door-open'],
    ['origin', 'i-lucide-shield-check'],
    ['outage', 'i-lucide-server-crash'],
    ['cache', 'i-lucide-database-zap'],
  ].map(([key, icon]) => ({
    title: t(`features.${key}.title`),
    description: t(`features.${key}.description`),
    icon,
  })),
)

const { data: list } = await useExampleList()
const categories = computed(() => exampleCategories
  .map(category => ({
    category,
    count: (list.value ?? []).filter(e => e.category === category).length,
  }))
  .filter(c => c.count))
</script>

<template>
  <div>
    <div class="relative overflow-hidden">
      <div
        class="hero-mountains pointer-events-none absolute inset-0 -z-10"
        aria-hidden="true"
      />
      <UPageHero
        :title="t('hero.title')"
        :description="t('hero.description')"
        orientation="horizontal"
        :ui="{ title: 'text-3xl sm:text-4xl lg:text-5xl leading-tight', description: 'text-base sm:text-lg' }"
      >
        <template #headline>
          <UBadge
            :label="t('hero.badge')"
            variant="subtle"
          />
        </template>

        <template #links>
          <div class="space-y-6">
            <ul class="space-y-2">
              <li
                v-for="point in points"
                :key="point.key"
                class="flex items-center gap-2 text-highlighted"
              >
                <UIcon
                  :name="point.icon"
                  class="size-5 shrink-0 text-primary"
                  aria-hidden="true"
                />
                {{ t(`hero.points.${point.key}`) }}
              </li>
            </ul>
            <div class="flex flex-wrap gap-3">
              <UButton
                :label="t('hero.start')"
                :to="localePath('/docs/getting-started')"
                trailing-icon="i-lucide-arrow-right"
                size="xl"
              />
              <UButton
                :label="t('hero.github')"
                :to="projectInfo.repository"
                target="_blank"
                icon="i-simple-icons-github"
                color="neutral"
                variant="subtle"
                size="xl"
              />
            </div>
            <p class="text-sm text-muted">
              {{ t('hero.status', { version: projectInfo.version, nuxt: projectInfo.nuxt }) }}
            </p>
          </div>
        </template>

        <div class="min-w-0 space-y-3">
          <CodeBlock
            :code="`npm install ${projectInfo.packageName}`"
            copyable
          />
          <CodeBlock
            filename="server/api/orders.get.ts"
            :code="heroCode"
          />
        </div>
      </UPageHero>
    </div>

    <UPageSection
      id="problem"
      :headline="t('problem.headline')"
      :title="t('problem.title')"
      :description="t('problem.description')"
    >
      <HomeProblem />
    </UPageSection>

    <UPageSection
      id="how-it-works"
      :headline="t('flow.headline')"
      :title="t('flow.title')"
      :description="t('flow.description')"
    >
      <HomeFlow />
    </UPageSection>

    <UPageSection
      id="build-check"
      :headline="t('build.headline')"
      :title="t('build.title')"
      :description="t('build.description')"
    >
      <HomeBuildCheck />
    </UPageSection>

    <UPageSection
      id="features"
      :headline="t('features.headline')"
      :title="t('features.title')"
      :features="features"
    />

    <UPageSection
      id="quick-start"
      :headline="t('quickStart.headline')"
      :title="t('quickStart.title')"
      :description="t('quickStart.description')"
    >
      <HomeQuickStart />
    </UPageSection>

    <UPageSection
      id="simulator"
      :headline="t('simulator.headline')"
      :title="t('simulator.title')"
      :description="t('simulator.description')"
    >
      <RequestSimulator />
    </UPageSection>

    <UPageSection
      id="architecture"
      :headline="t('layers.headline')"
      :title="t('layers.title')"
      :description="t('layers.description')"
    >
      <LayerStack />
    </UPageSection>

    <UPageSection
      id="integrations"
      :headline="t('integrations.headline')"
      :title="t('integrations.title')"
      :description="t('integrations.description')"
    >
      <HomeIntegrations />
    </UPageSection>

    <UPageSection
      id="security"
      :headline="t('securitySummary.headline')"
      :title="t('securitySummary.title')"
      :description="t('securitySummary.description')"
    >
      <HomeSecuritySummary />
    </UPageSection>

    <UPageSection
      id="examples"
      :headline="t('home.examples.headline')"
      :title="t('home.examples.title')"
      :description="t('home.examples.description')"
      :links="[{ label: t('home.examples.link'), to: localePath('/examples'), trailingIcon: 'i-lucide-arrow-right', color: 'neutral', variant: 'outline' }]"
    >
      <UPageGrid>
        <UPageCard
          v-for="c in categories"
          :key="c.category"
          :title="t(`examples.categories.${c.category}`)"
          :description="t(`examples.categoryDescriptions.${c.category}`)"
          :to="`${localePath('/examples')}#${c.category}`"
          variant="outline"
        >
          <template #footer>
            <span class="text-sm text-muted">{{ t('home.examples.count', { count: c.count }) }}</span>
          </template>
        </UPageCard>
      </UPageGrid>
    </UPageSection>

    <UPageSection
      id="project"
      :headline="t('project.headline')"
      :title="t('project.title')"
      :description="t('project.description')"
    >
      <HomeProjectInfo />
    </UPageSection>

    <UPageSection
      :title="t('brand.title')"
      :description="t('brand.description')"
    >
      <template #headline>
        <div class="flex justify-center mb-2">
          <BrandLogo class="h-8 sm:h-10" />
        </div>
      </template>
      <template #links>
        <UButton
          :label="t('brand.link')"
          to="https://github.com/kurashina-design"
          target="_blank"
          icon="i-simple-icons-github"
          color="neutral"
          variant="outline"
        />
      </template>
    </UPageSection>
  </div>
</template>
