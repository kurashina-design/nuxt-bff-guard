<script setup lang="ts">
// The same code as docs/getting-started, which is type-checked against the module.
const { t } = useI18n()
const localePath = useLocalePath()

const installs = [
  { label: 'npm', slot: 'npm', code: `npm install ${projectInfo.packageName}` },
  { label: 'pnpm', slot: 'pnpm', code: `pnpm add ${projectInfo.packageName}` },
  { label: 'yarn', slot: 'yarn', code: `yarn add ${projectInfo.packageName}` },
]

const config = `export default defineNuxtConfig({
  modules: ['${projectInfo.packageName}'],
  bffGuard: {
    verifyUser: './server/auth/verify-user.ts',
  },
})`

const verify = `import { createError } from 'h3'
import type { VerifyUser } from '${projectInfo.packageName}'

export default (async (event) => {
  const session = await getMySession(event)
  if (!session) throw createError({ statusCode: 401 })
  return { viaBearer: false }
}) satisfies VerifyUser`

const before = `export default defineEventHandler(async (event) => {
  const session = await getMySession(event)
  if (!session) throw createError({ statusCode: 401 })
  return await listOrdersForUser(event)
})`

const after = `import { defineBffHandler } from '#bff-guard'

export default defineBffHandler(async (event) => {
  return await listOrdersForUser(event)
})`
</script>

<template>
  <div class="space-y-10">
    <ol class="grid gap-8 lg:grid-cols-2">
      <li class="min-w-0 lg:col-span-2 lg:max-w-xl">
        <h3 class="mb-3 flex items-center gap-2 font-semibold text-highlighted">
          <span class="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm text-primary">1</span>
          {{ t('quickStart.steps.install') }}
        </h3>
        <UTabs
          :items="installs"
          size="sm"
          variant="link"
        >
          <template
            v-for="item in installs"
            :key="item.slot"
            #[item.slot]
          >
            <CodeBlock
              :code="item.code"
              copyable
            />
          </template>
        </UTabs>
      </li>
      <li class="min-w-0">
        <h3 class="mb-3 flex items-center gap-2 font-semibold text-highlighted">
          <span class="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm text-primary">2</span>
          {{ t('quickStart.steps.config') }}
        </h3>
        <CodeBlock
          filename="nuxt.config.ts"
          :code="config"
        />
      </li>
      <li class="min-w-0">
        <h3 class="mb-3 flex items-center gap-2 font-semibold text-highlighted">
          <span class="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm text-primary">3</span>
          {{ t('quickStart.steps.verify') }}
        </h3>
        <CodeBlock
          filename="server/auth/verify-user.ts"
          :code="verify"
        />
      </li>
    </ol>

    <div>
      <h3 class="mb-3 flex items-center gap-2 font-semibold text-highlighted">
        <span class="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm text-primary">4</span>
        {{ t('quickStart.steps.route') }}
      </h3>
      <div class="grid gap-4 lg:grid-cols-2">
        <div class="min-w-0">
          <p class="mb-2 text-sm text-muted">
            {{ t('quickStart.compareBefore') }}
          </p>
          <CodeBlock
            filename="server/api/orders.get.ts"
            :code="before"
          />
        </div>
        <div class="min-w-0">
          <p class="mb-2 text-sm text-primary">
            {{ t('quickStart.compareAfter') }}
          </p>
          <CodeBlock
            filename="server/api/orders.get.ts"
            :code="after"
          />
        </div>
      </div>
    </div>

    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <p class="text-sm text-muted">
        {{ t('quickStart.visitorNote') }}
        <ULink
          :to="localePath('/docs/sites-without-users')"
          class="text-primary underline-offset-2 hover:underline"
        >{{ t('quickStart.visitorLink') }}</ULink>
      </p>
      <UButton
        :label="t('quickStart.link')"
        :to="localePath('/docs/getting-started')"
        trailing-icon="i-lucide-arrow-right"
        class="shrink-0"
      />
    </div>
  </div>
</template>
