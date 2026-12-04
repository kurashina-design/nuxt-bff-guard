<script setup lang="ts">
// Runs the guard's own decision functions (src/runtime/policy.ts) in the browser,
// in the same order as defineBffHandler, with an optional rate limiter in front.
import { failureStatus, hasBearerShape, isSameOriginRequest } from '#bff-guard-policy'

const { t } = useI18n()

type Credential = 'none' | 'cookie' | 'bearer'
type Outcome = 'accept' | 'invalid' | 'forbidden' | 'outage'
type StepState = 'pass' | 'deny' | 'skip'

const writeMethods = ['POST', 'PUT', 'PATCH', 'DELETE']
const appOrigin = 'https://app.example'

const method = ref('POST')
const isPublic = ref(false)
const credential = ref<Credential>('cookie')
const outcome = ref<Outcome>('accept')
const secFetchSite = ref<'absent' | 'same-origin' | 'same-site' | 'cross-site' | 'none'>('same-origin')
const origin = ref<'absent' | 'same' | 'other'>('same')
const rateLimited = ref(false)

// Without any credential a real verifyUser cannot accept the request.
watch(credential, (value) => {
  if (value === 'none' && outcome.value === 'accept') outcome.value = 'invalid'
})

const methodItems = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']
const credentialItems = computed(() => (['none', 'cookie', 'bearer'] as const)
  .map(value => ({ value, label: t(`simulator.credential.${value}`) })))
const outcomeItems = computed(() => (['accept', 'invalid', 'forbidden', 'outage'] as const)
  .map(value => ({ value, label: t(`simulator.outcome.${value}`), disabled: value === 'accept' && credential.value === 'none' })))
const siteItems = computed(() => (['absent', 'same-origin', 'same-site', 'cross-site', 'none'] as const)
  .map(value => ({ value, label: value === 'absent' ? t('simulator.absent') : value })))
const originItems = computed(() => [
  { value: 'absent', label: t('simulator.absent') },
  { value: 'same', label: appOrigin },
  { value: 'other', label: 'https://evil.example' },
])

const thrown: Record<Exclude<Outcome, 'accept'>, unknown> = {
  invalid: { statusCode: 401 },
  forbidden: { statusCode: 403 },
  outage: new Error('auth backend unavailable'),
}

const result = computed(() => {
  const steps: { key: string, state: StepState, status?: number }[] = []
  const finish = (status: number) => ({ steps, status })

  if (rateLimited.value) {
    steps.push({ key: 'rateLimit', state: 'deny', status: 429 })
    return finish(429)
  }
  steps.push({ key: 'rateLimit', state: 'pass' })

  let verifiedBearer = false
  if (isPublic.value) {
    steps.push({ key: 'verify', state: 'skip' })
  }
  else {
    const authorization = credential.value === 'bearer' ? 'Bearer eyJhbGciOi...' : null
    if (outcome.value !== 'accept') {
      const status = failureStatus(thrown[outcome.value])
      steps.push({ key: 'verify', state: 'deny', status })
      return finish(status)
    }
    verifiedBearer = hasBearerShape(authorization) && credential.value === 'bearer'
    steps.push({ key: 'verify', state: 'pass' })
  }

  if (!writeMethods.includes(method.value)) {
    steps.push({ key: 'origin', state: 'skip' })
  }
  else if (verifiedBearer) {
    steps.push({ key: 'origin', state: 'skip' })
  }
  else {
    const ok = isSameOriginRequest(
      secFetchSite.value === 'absent' ? null : secFetchSite.value,
      origin.value === 'absent' ? null : origin.value === 'same' ? appOrigin : 'https://evil.example',
      () => appOrigin,
    )
    if (!ok) {
      steps.push({ key: 'origin', state: 'deny', status: 403 })
      return finish(403)
    }
    steps.push({ key: 'origin', state: 'pass' })
  }

  steps.push({ key: 'handler', state: 'pass' })
  return finish(200)
})

const reason = computed(() => {
  const denied = result.value.steps.find(step => step.state === 'deny')
  if (denied?.key === 'rateLimit') return t('simulator.reason.rateLimit')
  if (denied?.key === 'verify') return t(`simulator.reason.${outcome.value}`)
  if (denied?.key === 'origin') return t('simulator.reason.origin')
  const originStep = result.value.steps.find(step => step.key === 'origin')
  if (originStep?.state === 'skip' && writeMethods.includes(method.value)) return t('simulator.reason.bearerSkip')
  return isPublic.value ? t('simulator.reason.public') : t('simulator.reason.ok')
})

const request = computed(() => {
  const lines = [`${method.value} /api/${isPublic.value ? 'session' : 'orders'} HTTP/1.1`, 'Host: app.example']
  if (credential.value === 'cookie') lines.push('Cookie: session=…')
  if (credential.value === 'bearer') lines.push('Authorization: Bearer eyJhbGciOi…')
  if (secFetchSite.value !== 'absent') lines.push(`Sec-Fetch-Site: ${secFetchSite.value}`)
  if (origin.value !== 'absent') lines.push(`Origin: ${origin.value === 'same' ? appOrigin : 'https://evil.example'}`)
  return lines.join('\n')
})

const statusColor = computed(() => (result.value.status === 200 ? 'success' : result.value.status === 503 ? 'warning' : 'error'))
const icons: Record<StepState, string> = { pass: 'i-lucide-circle-check', deny: 'i-lucide-circle-x', skip: 'i-lucide-circle-minus' }
const iconColors: Record<StepState, string> = { pass: 'text-success', deny: 'text-error', skip: 'text-dimmed' }
</script>

<template>
  <div class="grid gap-6 lg:grid-cols-2">
    <div class="grid gap-4 sm:grid-cols-2">
      <UFormField :label="t('simulator.method')">
        <USelect
          v-model="method"
          :items="methodItems"
          class="w-full"
        />
      </UFormField>
      <UFormField :label="t('simulator.credentials')">
        <USelect
          v-model="credential"
          :items="credentialItems"
          class="w-full"
        />
      </UFormField>
      <UFormField
        :label="t('simulator.verifyUser')"
        :help="isPublic ? t('simulator.publicHelp') : undefined"
      >
        <USelect
          v-model="outcome"
          :items="outcomeItems"
          :disabled="isPublic"
          class="w-full"
        />
      </UFormField>
      <UFormField label="Sec-Fetch-Site">
        <USelect
          v-model="secFetchSite"
          :items="siteItems"
          class="w-full"
        />
      </UFormField>
      <UFormField label="Origin">
        <USelect
          v-model="origin"
          :items="originItems"
          class="w-full"
        />
      </UFormField>
      <div class="flex flex-col justify-end gap-3">
        <USwitch
          v-model="isPublic"
          :label="t('simulator.public')"
        />
        <USwitch
          v-model="rateLimited"
          :label="t('simulator.rateLimited')"
        />
      </div>
      <pre class="sm:col-span-2 overflow-x-auto rounded-md bg-elevated p-3 text-xs"><code>{{ request }}</code></pre>
    </div>

    <UCard variant="outline">
      <template #header>
        <div class="flex items-center justify-between gap-3">
          <span class="text-sm font-medium">{{ t('simulator.response') }}</span>
          <UBadge
            :label="String(result.status)"
            :color="statusColor"
            size="lg"
            class="font-mono"
          />
        </div>
      </template>
      <ol class="space-y-3">
        <li
          v-for="step in result.steps"
          :key="step.key"
          class="flex items-start gap-3"
        >
          <UIcon
            :name="icons[step.state]"
            :class="['mt-0.5 size-5 shrink-0', iconColors[step.state]]"
          />
          <div class="min-w-0">
            <p class="text-sm font-medium text-highlighted">
              {{ t(`simulator.steps.${step.key}.title`) }}
              <span
                v-if="step.status"
                class="font-mono text-error"
              >→ {{ step.status }}</span>
            </p>
            <p class="text-xs text-muted">
              {{ t(`simulator.steps.${step.key}.description`) }}
            </p>
          </div>
        </li>
      </ol>
      <template #footer>
        <p class="text-sm">
          {{ reason }}
        </p>
      </template>
    </UCard>
  </div>
</template>
