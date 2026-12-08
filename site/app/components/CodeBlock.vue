<script setup lang="ts">
// A plain, unhighlighted code panel with an optional file name and copy button.
// Kept dependency-free so the home page does not load a highlighter.
const props = defineProps<{
  code: string
  filename?: string
  copyable?: boolean
}>()

const { t } = useI18n()
const copied = ref(false)

async function copy() {
  await navigator.clipboard.writeText(props.code)
  copied.value = true
  setTimeout(() => (copied.value = false), 2000)
}
</script>

<template>
  <div class="overflow-hidden rounded-lg border border-default bg-elevated/60">
    <div
      v-if="filename || copyable"
      class="flex items-center justify-between gap-2 border-b border-default px-3 py-1.5"
    >
      <span class="truncate font-mono text-xs text-muted">{{ filename }}</span>
      <UButton
        v-if="copyable"
        :icon="copied ? 'i-lucide-check' : 'i-lucide-copy'"
        :aria-label="copied ? t('common.copied') : t('common.copy')"
        color="neutral"
        variant="ghost"
        size="xs"
        @click="copy"
      />
    </div>
    <pre class="overflow-x-auto p-4 text-[13px] leading-relaxed"><code>{{ code }}</code></pre>
  </div>
</template>
