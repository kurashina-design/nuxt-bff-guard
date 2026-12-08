import type { ContentNavigationItem } from '@nuxt/content'

// The guard's own use cases first; combinations with other security tools last.
export const exampleCategories = ['visitor', 'auth', 'patterns', 'security'] as const
export type ExampleCategory = typeof exampleCategories[number]

/** The content collections for the current locale. */
export function useCollections() {
  const { locale } = useI18n()
  return {
    docs: computed(() => (locale.value === 'ja' ? 'docs_ja' : 'docs_en') as 'docs_en' | 'docs_ja'),
    examples: computed(() => (locale.value === 'ja' ? 'examples_ja' : 'examples_en') as 'examples_en' | 'examples_ja'),
  }
}

/** All examples of the current locale, sorted by category and order. */
export function useExampleList() {
  const { locale } = useI18n()
  const { examples } = useCollections()
  return useAsyncData(
    () => `examples-${locale.value}`,
    async () => {
      const list = await queryCollection(examples.value)
        .select('path', 'title', 'description', 'category', 'order', 'uses')
        .all()
      return list.sort((a, b) =>
        exampleCategories.indexOf(a.category) - exampleCategories.indexOf(b.category) || a.order - b.order)
    },
  )
}

export async function useSiteNavigation() {
  const { locale, t } = useI18n()
  const { docs } = useCollections()

  // Start both before awaiting: composables cannot be called after an await inside a plain function.
  const docsRequest = useAsyncData(
    () => `docs-navigation-${locale.value}`,
    () => queryCollectionNavigation(docs.value),
  )
  const examplesRequest = useExampleList()
  const [{ data: docsTree }, { data: exampleList }] = await Promise.all([docsRequest, examplesRequest])

  // The docs live in one "docs" folder; show its pages without the folder level.
  function findDocs(items: ContentNavigationItem[] = []): ContentNavigationItem[] {
    for (const item of items) {
      if (item.path.endsWith('/docs'))
        return item.children ?? []
      const found = findDocs(item.children)
      if (found.length)
        return found
    }
    return []
  }

  const docsNavigation = computed(() => findDocs(docsTree.value ?? []))
  const examplesNavigation = computed<ContentNavigationItem[]>(() =>
    exampleCategories
      .map(category => ({
        title: t(`examples.categories.${category}`),
        path: `#${category}`,
        children: (exampleList.value ?? [])
          .filter(e => e.category === category)
          .map(e => ({ title: e.title, path: e.path })),
      }))
      .filter(group => group.children.length))

  return { docsNavigation, examplesNavigation }
}

/** Let long titles wrap in the side navigation instead of being cut off. */
export const navigationUi = { linkTitle: 'whitespace-normal overflow-visible text-clip' }
