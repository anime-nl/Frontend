import type {CatalogPage, CatalogProduct, CatalogQuery} from '#shared/utils/catalog'

/**
 * A list of products that starts with a server-rendered page and grows when the visitor asks for more. Starts over
 * whenever the filters change.
 * @param key Unique key of this list
 * @param filters A getter for the filters, so the list follows them
 * @param pageSize How many products to load at once
 * @returns The products so far, the total count, the loading and error state, and functions to load more or retry.
 * `loaded` resolves once the first page is there
 */
export function useCatalogList(key: string, filters: () => CatalogQuery, pageSize = 24) {
    const {matureQuery} = useMatureChoice()
    const query = computed(() => ({...filters(), ...matureQuery.value, limit: pageSize}))
    const firstPage = useFetch<CatalogPage>('/api/catalog/products', {
        key,
        query
    })
    const {data, status, error, refresh} = firstPage

    const laterProducts = ref<CatalogProduct[]>([])
    const loadingMore = ref(false)
    const loadMoreFailed = ref(false)

    const products = computed(() => [...(data.value?.products ?? []), ...laterProducts.value])
    const count = computed(() => data.value?.count ?? 0)

    watch(data, () => {
        laterProducts.value = []
        loadMoreFailed.value = false
    })

    /** Adds the next page to the list. */
    async function loadMore() {
        const startedFrom = data.value
        loadingMore.value = true
        loadMoreFailed.value = false

        try {
            const page = await $fetch<CatalogPage>('/api/catalog/products', {
                query: {...query.value, offset: products.value.length}
            })
            const filtersChanged = data.value !== startedFrom
            if (filtersChanged) return

            // The catalog can change between two pages, which moves products to another page
            const shown = new Set(products.value.map(({id}) => id))
            laterProducts.value.push(...page.products.filter(({id}) => !shown.has(id)))
        } catch {
            loadMoreFailed.value = true
        } finally {
            loadingMore.value = false
        }
    }

    return {
        products,
        count,
        hiddenMature: computed(() => data.value?.hidden_mature ?? 0),
        hasMore: computed(() => products.value.length < count.value),
        pending: computed(() => status.value === 'pending'),
        failed: computed(() => !!error.value),
        loadingMore,
        loadMoreFailed,
        loadMore,
        refresh,
        loaded: firstPage.then(() => undefined)
    }
}

export type CatalogListState = ReturnType<typeof useCatalogList>
