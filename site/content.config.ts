import { defineCollection, defineContentConfig, z } from '@nuxt/content'

const docs = (locale: 'en' | 'ja') => defineCollection({
  type: 'page',
  source: { include: `${locale}/docs/**`, prefix: locale === 'en' ? '/docs' : '/ja/docs' },
})

const examples = (locale: 'en' | 'ja') => defineCollection({
  type: 'page',
  source: { include: `${locale}/examples/**`, prefix: locale === 'en' ? '/examples' : '/ja/examples' },
  schema: z.object({
    category: z.enum(['visitor', 'auth', 'security', 'patterns']),
    order: z.number(),
    // Packages or APIs the recipe combines with the guard, for the gallery cards.
    uses: z.array(z.string()).default([]),
  }),
})

export default defineContentConfig({
  collections: {
    docs_en: docs('en'),
    docs_ja: docs('ja'),
    examples_en: examples('en'),
    examples_ja: examples('ja'),
  },
})
