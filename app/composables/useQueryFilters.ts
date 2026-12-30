/**
 * Keeps filters in the page's URL, so a filtered list can be shared, reloaded and reached with the back button.
 * @returns A function that changes some of the URL's query params and leaves the others alone
 */
export function useQueryFilters() {
    const route = useRoute()
    const router = useRouter()

    /**
     * @param changes The query params to change; an empty value removes the param
     */
    return async function setQuery(changes: Record<string, string>) {
        const query = Object.entries({...route.query, ...changes}).filter(([, value]) => value)
        await router.replace({query: Object.fromEntries(query)})
    }
}
