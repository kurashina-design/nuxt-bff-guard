<script setup lang="ts">
// Version, compatibility and the project's public resources, all from projectInfo.
const { t } = useI18n()

const facts = computed(() => [
  { label: t('project.version'), value: projectInfo.version },
  { label: t('project.nuxt'), value: t('project.nuxtValue', { nuxt: projectInfo.nuxt }) },
  { label: t('project.runtime'), value: t('project.runtimeValue') },
  { label: t('project.license'), value: 'MIT' },
])

const links = [
  { key: 'github', icon: 'i-simple-icons-github' },
  { key: 'npm', icon: 'i-simple-icons-npm' },
  { key: 'changelog', icon: 'i-lucide-history' },
  { key: 'issues', icon: 'i-lucide-circle-dot' },
  { key: 'security', icon: 'i-lucide-shield' },
  { key: 'contributing', icon: 'i-lucide-git-pull-request' },
] as const
</script>

<template>
  <div class="space-y-6">
    <dl class="grid grid-cols-2 gap-4 rounded-lg border border-default p-5 md:grid-cols-4">
      <div
        v-for="fact in facts"
        :key="fact.label"
      >
        <dt class="text-xs text-muted">
          {{ fact.label }}
        </dt>
        <dd class="mt-1 font-medium text-highlighted">
          {{ fact.value }}
        </dd>
      </div>
    </dl>
    <ul class="flex flex-wrap justify-center gap-2">
      <li
        v-for="link in links"
        :key="link.key"
      >
        <UButton
          :label="t(`project.links.${link.key}`)"
          :icon="link.icon"
          :to="projectInfo.links[link.key]"
          target="_blank"
          color="neutral"
          variant="outline"
        />
      </li>
    </ul>
    <p class="text-center text-sm text-muted">
      {{ t('project.report') }}
    </p>
  </div>
</template>
