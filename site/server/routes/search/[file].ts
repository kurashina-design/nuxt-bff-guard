import { queryCollectionSearchSections } from '@nuxt/content/server'

/** The search index of one language, /search/en.json or /search/ja.json, written to a file by `nuxt generate`. */
export default defineEventHandler(async (event) => {
  const file = getRouterParam(event, 'file')
  if (file !== 'en.json' && file !== 'ja.json')
    throw createError({ statusCode: 404 })

  const [docs, examples] = file === 'ja.json' ? ['docs_ja', 'examples_ja'] as const : ['docs_en', 'examples_en'] as const
  const options = { ignoredTags: ['style', 'pre'] }
  return [
    ...await queryCollectionSearchSections(event, docs, options),
    ...await queryCollectionSearchSections(event, examples, options),
  ]
})
