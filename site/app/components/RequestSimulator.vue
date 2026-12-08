<script setup lang="ts">
// Runs the guard's own decision functions (src/runtime/policy.ts) in the browser,
// in the same order as defineBffHandler in src/runtime/guard.ts.
import { failureStatus, hasBearerShape, isOwnPageFetch, isSameOriginRequest } from '#bff-guard-policy'
import type { Access } from '#bff-guard-policy'

const { t } = useI18n()

type Credential = 'none' | 'cookie' | 'bearer'
type Outcome = 'accept' | 'invalid' | 'forbidden' | 'outage'
type Site = 'absent' | 'same-origin' | 'same-site' | 'cross-site' | 'none'
type OriginChoice = 'absent' | 'same' | 'other'
type StepState = 'pass' | 'deny' | 'skip'

const writeMethods = ['POST', 'PUT', 'PATCH', 'DELETE']
const appOrigin = 'https://app.example'
const otherOrigin = 'https://evil.example'

const method = ref('POST')
const access = ref<Access>('user')
const credential = ref<Credential>('cookie')
const outcome = ref<Outcome>('accept')
const secFetchSite = ref<Site>('same-origin')
const origin = ref<OriginChoice>('same')

interface Preset {
  key: string
  access: Access
  method: string
  credential: Credential
  outcome: Outcome
  site: Site
  origin: OriginChoice
}
const presets: Preset[] = [
  { key: 'signedIn', access: 'user', method: 'POST', credential: 'cookie', outcome: 'accept', site: 'same-origin', origin: 'same' },
  { key: 'csrf', access: 'user', method: 'POST', credential: 'cookie', outcome: 'accept', site: 'cross-site', origin: 'other' },
  { key: 'anonymous', access: 'user', method: 'GET', credential: 'none', outcome: 'invalid', site: 'absent', origin: 'absent' },
  { key: 'bearer', access: 'user', method: 'POST', credential: 'bearer', outcome: 'accept', site: 'absent', origin: 'absent' },
  { key: 'contact', access: 'visitor', method: 'POST', credential: 'none', outcome: 'invalid', site: 'same-origin', origin: 'same' },
  { key: 'addressBar', access: 'visitor', method: 'GET', credential: 'none', outcome: 'invalid', site: 'none', origin: 'absent' },
  { key: 'outage', access: 'user', method: 'GET', credential: 'cookie', outcome: 'outage', site: 'same-origin', origin: 'absent' },
]
const activePreset = ref<string | null>('signedIn')

function applyPreset(preset: Preset) {
  access.value = preset.access
  method.value = preset.method
  credential.value = preset.credential
  outcome.value = preset.outcome
  secFetchSite.value = preset.site
  origin.value = preset.origin
  activePreset.value = preset.key
}

// Any manual change leaves the scenario.
watch([access, method, credential, outcome, secFetchSite, origin], () => {
  const preset = presets.find(p => p.key === activePreset.value)
  if (preset && (preset.access !== access.value || preset.method !== method.value || preset.credential !== credential.value
    || preset.outcome !== outcome.value || preset.site !== secFetchSite.value || preset.origin !== origin.value)) {
    activePreset.value = null
  }
})

// Without any credential a real verifyUser cannot accept the request.
watch(credential, (value) => {
  if (value === 'none' && outcome.value === 'accept') outcome.value = 'invalid'
})

const methodItems = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']
const accessItems = computed(() => (['user', 'visitor', 'public'] as const)
  .map(value => ({ value, label: t(`simulator.accessItems.${value}`) })))
const credentialItems = computed(() => (['none', 'cookie', 'bearer'] as const)
  .map(value => ({ value, label: t(`simulator.credential.${value}`) })))
const outcomeItems = computed(() => (['accept', 'invalid', 'forbidden', 'outage'] as const)
  .map(value => ({ value, label: t(`simulator.outcome.${value}`), disabled: value === 'accept' && credential.value === 'none' })))
const siteItems = computed(() => (['absent', 'same-origin', 'same-site', 'cross-site', 'none'] as const)
  .map(value => ({ value, label: value === 'absent' ? t('simulator.absent') : value })))
const originItems = computed(() => [
  { value: 'absent', label: t('simulator.absent') },
  { value: 'same', label: appOrigin },
  { value: 'other', label: otherOrigin },
])

const thrown: Record<Exclude<Outcome, 'accept'>, unknown> = {
  invalid: { statusCode: 401 },
  forbidden: { statusCode: 403 },
  outage: new Error('auth backend unavailable'),
}

const result = computed(() => {
  const steps: { key: string, state: StepState, status?: number }[] = []
  const finish = (status: number) => ({ steps, status })

  const site = secFetchSite.value === 'absent' ? null : secFetchSite.value
  if (access.value === 'visitor') {
    if (!isOwnPageFetch(site)) {
      steps.push({ key: 'pageFetch', state: 'deny', status: 403 })
      return finish(403)
    }
    steps.push({ key: 'pageFetch', state: 'pass' })
    steps.push({ key: 'handler', state: 'pass' })
    return finish(200)
  }

  let verifiedBearer = false
  if (access.value === 'public') {
    steps.push({ key: 'verify', state: 'skip' })
  }
  else {
    const authorization = credential.value === 'bearer' ? 'Bearer eyJhbGciOi...' : null
    if (outcome.value !== 'accept') {
      const status = failureStatus(thrown[outcome.value])
      steps.push({ key: 'verify', state: 'deny', status })
      return finish(status)
    }
    // A verifyUser for Bearer clients returns { viaBearer: true }.
    verifiedBearer = hasBearerShape(authorization) && credential.value === 'bearer'
    steps.push({ key: 'verify', state: 'pass' })
  }

  if (!writeMethods.includes(method.value) || verifiedBearer) {
    steps.push({ key: 'origin', state: 'skip' })
  }
  else {
    const ok = isSameOriginRequest(
      site,
      origin.value === 'absent' ? null : origin.value === 'same' ? appOrigin : otherOrigin,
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
  if (denied?.key === 'verify') return t(`simulator.reason.${outcome.value}`)
  if (denied?.key === 'origin') return t('simulator.reason.origin')
  if (denied?.key === 'pageFetch') return t('simulator.reason.visitorDenied')
  if (access.value === 'visitor') return t('simulator.reason.visitorOk')
  const originStep = result.value.steps.find(step => step.key === 'origin')
  const isWrite = writeMethods.includes(method.value)
  if (originStep?.state === 'skip' && isWrite) return t('simulator.reason.bearerSkip')
  if (originStep?.state === 'pass' && secFetchSite.value === 'none') return t('simulator.reason.originNone')
  return access.value === 'public' ? t('simulator.reason.public') : t('simulator.reason.ok')
})

const request = computed(() => {
  const path = { user: 'orders', visitor: 'contact', public: 'session' }[access.value]
  const lines = [`${method.value} /api/${path} HTTP/1.1`, 'Host: app.example']
  if (credential.value === 'cookie') lines.push('Cookie: session=…')
  if (credential.value === 'bearer') lines.push('Authorization: Bearer eyJhbGciOi…')
  if (secFetchSite.value !== 'absent') lines.push(`Sec-Fetch-Site: ${secFetchSite.value}`)
  if (origin.value !== 'absent') lines.push(`Origin: ${origin.value === 'same' ? appOrigin : otherOrigin}`)
  return lines.join('\n')
})

const statusColor = computed(() => (result.value.status === 200 ? 'success' : result.value.status === 503 ? 'warning' : 'error'))
const icons: Record<StepState, string> = { pass: 'i-lucide-circle-check', deny: 'i-lucide-circle-x', skip: 'i-lucide-circle-minus' }
const iconColors: Record<StepState, string> = { pass: 'text-success', deny: 'text-error', skip: 'text-dimmed' }
</script>

<template>
  <div class="space-y-6">
    <div>
      <p
        id="simulator-presets"
        class="mb-2 text-sm font-medium text-highlighted"
      >
        {{ t('simulator.presetsLabel') }}
      </p>
      <div
        class="flex flex-wrap gap-2"
        role="group"
        aria-labelledby="simulator-presets"
      >
        <UButton
          v-for="preset in presets"
          :key="preset.key"
          :label="t(`simulator.presets.${preset.key}`)"
          :aria-pressed="activePreset === preset.key"
          :color="activePreset === preset.key ? 'primary' : 'neutral'"
          :variant="activePreset === preset.key ? 'soft' : 'outline'"
          size="sm"
          @click="applyPreset(preset)"
        />
      </div>
    </div>

    <div class="grid gap-6 lg:grid-cols-2">
      <div class="grid content-start gap-4 sm:grid-cols-2">
        <UFormField
          :label="t('simulator.access')"
          :help="t('simulator.accessHelp')"
          class="sm:col-span-2"
        >
          <USelect
            v-model="access"
            :items="accessItems"
            class="w-full"
          />
        </UFormField>
        <UFormField
          :label="t('simulator.method')"
          :help="t('simulator.methodHelp')"
        >
          <USelect
            v-model="method"
            :items="methodItems"
            class="w-full"
          />
        </UFormField>
        <UFormField
          :label="t('simulator.credentials')"
          :help="t('simulator.credentialsHelp')"
        >
          <USelect
            v-model="credential"
            :items="credentialItems"
            class="w-full"
          />
        </UFormField>
        <UFormField
          :label="t('simulator.verifyUser')"
          :help="access === 'user' ? t('simulator.verifyUserHelp') : t('simulator.verifyUserSkipped')"
          class="sm:col-span-2"
        >
          <USelect
            v-model="outcome"
            :items="outcomeItems"
            :disabled="access !== 'user'"
            class="w-full"
          />
        </UFormField>
        <UFormField
          label="Sec-Fetch-Site"
          :help="t('simulator.secFetchSiteHelp')"
        >
          <USelect
            v-model="secFetchSite"
            :items="siteItems"
            class="w-full"
          />
        </UFormField>
        <UFormField
          label="Origin"
          :help="t('simulator.originHelp')"
        >
          <USelect
            v-model="origin"
            :items="originItems"
            class="w-full"
          />
        </UFormField>
        <div class="sm:col-span-2">
          <p class="mb-1 text-xs text-muted">
            {{ t('simulator.request') }}
          </p>
          <pre class="overflow-x-auto rounded-md bg-elevated p-3 text-xs"><code>{{ request }}</code></pre>
        </div>
      </div>

      <UCard variant="outline">
        <template #header>
          <div
            class="flex items-center justify-between gap-3"
            aria-live="polite"
          >
            <span class="text-sm font-medium">{{ t('simulator.response') }}</span>
            <UBadge
              :label="String(result.status)"
              :color="statusColor"
              size="lg"
              class="font-mono"
            />
          </div>
        </template>
        <p class="mb-4 rounded-md bg-elevated px-3 py-2 text-xs text-toned">
          <span class="font-medium text-highlighted">{{ t('simulator.policy') }}:</span>
          {{ t(`simulator.policies.${access}`) }}
        </p>
        <ol class="space-y-3">
          <li
            v-for="step in result.steps"
            :key="step.key"
            class="flex items-start gap-3"
          >
            <UIcon
              :name="icons[step.state]"
              :class="['mt-0.5 size-5 shrink-0', iconColors[step.state]]"
              aria-hidden="true"
            />
            <div class="min-w-0">
              <p class="text-sm font-medium text-highlighted">
                {{ t(`simulator.steps.${step.key}.title`) }}
                <span class="sr-only">: {{ t(`simulator.state.${step.state}`) }}</span>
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
          <div aria-live="polite">
            <p class="mb-1 text-xs font-medium text-muted">
              {{ t('simulator.why') }}
            </p>
            <p class="text-sm">
              {{ reason }}
            </p>
          </div>
        </template>
      </UCard>
    </div>

    <div class="rounded-lg border border-default p-4 text-sm">
      <p class="mb-2 flex items-center gap-2 font-medium text-highlighted">
        <UIcon
          name="i-lucide-flask-conical"
          class="size-4 text-primary"
          aria-hidden="true"
        />
        {{ t('simulator.fidelity.title') }}
      </p>
      <ul class="list-disc space-y-1 ps-5 text-muted">
        <li>{{ t('simulator.fidelity.same') }}</li>
        <li>{{ t('simulator.fidelity.simulated') }}</li>
        <li>{{ t('simulator.fidelity.notIncluded') }}</li>
      </ul>
    </div>
  </div>
</template>
