import {DEFAULT_FREE_SHIPPING_FROM, formatFreeShippingFrom} from '#shared/utils/shipping'

/**
 * From which value a shipment is free. Loaded once per visit, because many components show it.
 * @returns The amount in euros as `from`, and written in the visitor's language as `formatted`
 */
export function useFreeShipping() {
    const {localeProperties} = useI18n()
    const {data} = useFetch<{from: number}>('/api/free-shipping', {
        key: 'free-shipping',
        getCachedData: (key, nuxtApp) => nuxtApp.payload.data[key]
    })

    const from = computed(() => data.value?.from ?? DEFAULT_FREE_SHIPPING_FROM)
    const formatted = computed(() => formatFreeShippingFrom(from.value, localeProperties.value.language!))

    return {from, formatted}
}
