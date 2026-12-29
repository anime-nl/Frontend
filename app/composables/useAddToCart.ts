/**
 * Puts products in the cart from anywhere in the shop and tells the visitor how it went. Does not read the cart
 * itself, so every product card can use it.
 * @returns Whether a product is being added, and the function that adds one
 */
export function useAddToCart() {
    const toast = useToast()
    const localePath = useLocalePath()
    const {t} = useI18n()
    const adding = ref(false)

    /**
     * Adds a variant to the cart, creating the cart when there is none yet.
     * @param variantId Medusa variant id
     * @param quantity Number of units to add
     * @param title Product title, for the message
     * @returns Whether it worked
     */
    async function addToCart(variantId: string, quantity: number, title: string): Promise<boolean> {
        if (adding.value) return false
        adding.value = true

        try {
            await $fetch('/api/cart/items', {method: 'POST', body: {variant_id: variantId, quantity}})
            await refreshNuxtData('cart')
            toast.add({
                title: t('product.addedToCartTitle'),
                description: `${quantity} × ${title}`,
                color: 'success',
                icon: 'i-lucide-circle-check',
                actions: [{label: t('product.toCart'), to: localePath('/cart'), variant: 'link', size: 'md'}]
            })
            return true
        } catch {
            toast.add({
                title: t('product.addToCartErrorTitle'),
                description: t('product.addToCartErrorDescription'),
                color: 'error',
                icon: 'i-lucide-circle-alert'
            })
            return false
        } finally {
            adding.value = false
        }
    }

    return {adding, addToCart}
}
