<script setup lang="ts">
// The layers a request passes through, outermost first, and who handles each one.
// The order follows Nitro 2.14 (see layers.note); hosting setups can add layers in front.
const { t } = useI18n()

const layers = [
  { key: 'edge', icon: 'i-lucide-cloud' },
  { key: 'proxy', icon: 'i-lucide-arrow-right-left' },
  { key: 'nitro', icon: 'i-lucide-layers' },
  { key: 'guard', icon: 'i-lucide-shield-check', highlight: true },
  { key: 'handler', icon: 'i-lucide-square-function' },
  { key: 'backend', icon: 'i-lucide-database' },
]
</script>

<template>
  <div class="mx-auto max-w-4xl">
    <ol>
      <li
        v-for="(layer, index) in layers"
        :key="layer.key"
      >
        <div :class="layer.key === 'guard' ? 'grid gap-2 md:grid-cols-[1fr_auto_16rem] md:items-stretch' : ''">
          <div
            :class="[
              'flex gap-4 rounded-lg border p-4',
              layer.highlight ? 'border-primary bg-primary/5 ring-1 ring-primary/30' : 'border-default bg-default',
            ]"
          >
            <UIcon
              :name="layer.icon"
              :class="['mt-0.5 size-6 shrink-0', layer.highlight ? 'text-primary' : 'text-muted']"
              aria-hidden="true"
            />
            <div class="min-w-0">
              <p class="font-medium text-highlighted">
                {{ t(`layers.${layer.key}.title`) }}
              </p>
              <p class="mt-0.5 text-xs text-muted">
                <span class="sr-only">{{ t('layers.owner') }}: </span>{{ t(`layers.${layer.key}.owner`) }}
              </p>
              <p class="mt-1.5 text-sm text-toned">
                {{ t(`layers.${layer.key}.description`) }}
              </p>
            </div>
          </div>
          <template v-if="layer.key === 'guard'">
            <div
              class="flex items-center justify-center text-dimmed"
              aria-hidden="true"
            >
              <UIcon
                name="i-lucide-arrow-left-right"
                class="size-4 rotate-90 md:rotate-0"
              />
            </div>
            <div class="flex gap-3 rounded-lg border border-dashed border-default p-4">
              <UIcon
                name="i-lucide-key-round"
                class="mt-0.5 size-5 shrink-0 text-muted"
                aria-hidden="true"
              />
              <div class="min-w-0">
                <p class="font-medium text-highlighted">
                  {{ t('layers.auth.title') }}
                </p>
                <p class="mt-0.5 text-xs text-muted">
                  {{ t('layers.auth.owner') }}
                </p>
                <p class="mt-1.5 text-sm text-toned">
                  {{ t('layers.auth.description') }}
                </p>
              </div>
            </div>
          </template>
        </div>
        <div
          v-if="index < layers.length - 1"
          class="flex justify-center py-1 text-dimmed"
          aria-hidden="true"
        >
          <UIcon
            name="i-lucide-arrow-down"
            class="size-4"
          />
        </div>
      </li>
    </ol>
    <p class="mt-6 flex items-start gap-2 text-sm text-muted">
      <UIcon
        name="i-lucide-info"
        class="mt-0.5 size-4 shrink-0"
        aria-hidden="true"
      />
      {{ t('layers.note') }}
    </p>
  </div>
</template>
