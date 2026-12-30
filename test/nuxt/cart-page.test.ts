import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import {mockNuxtImport, mountSuspended, registerEndpoint} from '@nuxt/test-utils/runtime'
import {createError, readBody} from 'h3'
import CartPage from '~/pages/cart/index.vue'

const fakeRequestEvent = vi.hoisted(() => ({marker: 'fake-request-event'}))
const forwardSetCookieMock = vi.hoisted(() => vi.fn())
mockNuxtImport('useRequestEvent', () => () => fakeRequestEvent)
mockNuxtImport('forwardSetCookie', () => forwardSetCookieMock)

const cartWithItems = {
    id: 'cart_1',
    currency_code: 'eur',
    subtotal: 18.0,
    tax_total: 3.8,
    item_subtotal: 18.0,
    original_item_tax_total: 3.8,
    discount_total: 0,
    item_total: 21.8,
    total: 21.8,
    promotions: [] as {id: string; code: string | null; is_automatic?: boolean}[],
    items: [
        {
            id: 'item_1',
            title: 'Acrylic Zhongli Keychain',
            thumbnail: 'https://example.com/zhongli.jpg',
            variant_title: 'Default',
            quantity: 2,
            unit_price: 10.9
        }
    ] as {
        id: string
        title: string
        thumbnail: string
        variant_title: string
        quantity: number
        unit_price: number
        product?: {metadata: Record<string, string>}
    }[]
}

let cart: typeof cartWithItems | null = cartWithItems
let lastPutBody: unknown
let lastDeletedItemId: string | undefined
let lastPromotionBody: unknown
let applyShouldFail = false
let applyFailureStatusMessage = 'That promo code is not valid.'
let applyFailureCode: string | undefined
let removeShouldFail = false
let updateShouldFail = false

let shippingPlan: object | null = null
registerEndpoint('/api/cart', () => ({cart, shipping_plan: shippingPlan}))
registerEndpoint('/api/cart/promotions', {
    method: 'POST',
    handler: async (event) => {
        lastPromotionBody = await readBody(event)
        if (applyShouldFail) {
            throw createError({
                statusCode: 400,
                statusMessage: applyFailureStatusMessage,
                data: applyFailureCode ? {code: applyFailureCode} : undefined
            })
        }
        cart = {...cartWithItems, promotions: [{id: 'promo_1', code: (lastPromotionBody as {code: string}).code}]}
        return {cart}
    }
})
registerEndpoint('/api/cart/promotions', {
    method: 'DELETE',
    handler: async (event) => {
        lastPromotionBody = await readBody(event)
        if (removeShouldFail) throw createError({statusCode: 500, statusMessage: 'Could not remove promo code'})
        cart = {...cartWithItems, promotions: []}
        return {cart}
    }
})
registerEndpoint('/api/cart/items/item_1', {
    method: 'PUT',
    handler: async (event) => {
        lastPutBody = await readBody(event)
        if (updateShouldFail) throw createError({statusCode: 400})
        return {
            cart: {
                ...cartWithItems,
                items: [{...cartWithItems.items[0]!, quantity: (lastPutBody as {quantity: number}).quantity}]
            }
        }
    }
})
registerEndpoint('/api/cart/items/item_1', {
    method: 'DELETE',
    handler: () => {
        lastDeletedItemId = 'item_1'
        return {cart: {...cartWithItems, items: []}}
    }
})

const eur = (amount: number) => new Intl.NumberFormat('nl-NL', {style: 'currency', currency: 'EUR'}).format(amount)
const mountCart = () => mountSuspended(CartPage)

let wrapper: Awaited<ReturnType<typeof mountCart>> | undefined

beforeEach(() => {
    cart = cartWithItems
    lastPutBody = undefined
    lastDeletedItemId = undefined
    lastPromotionBody = undefined
    applyShouldFail = false
    applyFailureStatusMessage = 'That promo code is not valid.'
    applyFailureCode = undefined
    removeShouldFail = false
    updateShouldFail = false
    forwardSetCookieMock.mockClear()
})

afterEach(() => {
    wrapper?.unmount()
})

describe('cart page', () => {
    it('shows every line item with its quantity and price', async () => {
        wrapper = await mountCart()

        expect(wrapper.text()).toContain('Acrylic Zhongli Keychain')
        expect(wrapper.find('output').text()).toBe('2')
        expect(wrapper.find('ul li').text()).toContain(eur(21.8))
    })

    it('shows the price excl. VAT, the VAT amount and the total', async () => {
        wrapper = await mountCart()

        expect(wrapper.text()).toContain('Prijs excl. btw')
        expect(wrapper.text()).toContain(eur(18.0))
        expect(wrapper.text()).toContain('Btw')
        expect(wrapper.text()).toContain(eur(3.8))
        expect(wrapper.text()).toContain('Totaal')
        expect(wrapper.text()).toContain(eur(21.8))
    })

    it('does not show a discount row when there is no discount', async () => {
        wrapper = await mountCart()

        expect(wrapper.text()).not.toContain('Korting')
    })

    it('shows a discount row, and the breakdown rows reconcile, when a discount is applied', async () => {
        // A 10% promo code on a 100.00 excl.-VAT, 21% item: excl. VAT + VAT - discount = total.
        cart = {
            ...cartWithItems,
            item_subtotal: 100.0,
            original_item_tax_total: 21.0,
            discount_total: 12.1,
            item_total: 108.9,
            total: 108.9
        }
        wrapper = await mountCart()

        expect(wrapper.text()).toContain(eur(100.0))
        expect(wrapper.text()).toContain(eur(21.0))
        expect(wrapper.text()).toContain('Korting')
        expect(wrapper.text()).toContain(eur(12.1))
        expect(wrapper.text()).toContain(eur(108.9))
    })

    it('does not show the name Medusa gives the only variant of a product', async () => {
        wrapper = await mountCart()

        expect(wrapper.text()).not.toContain('Default')
    })

    it('shows which variant was chosen when there are several', async () => {
        cart = {...cartWithItems, items: [{...cartWithItems.items[0]!, variant_title: 'Large'}]}
        wrapper = await mountCart()

        expect(wrapper.text()).toContain('Large')
    })

    it('says when a pre-order in the cart is released', async () => {
        const item = {...cartWithItems.items[0]!, product: {metadata: {preorder_release_date: '2999-12-01'}}}
        cart = {...cartWithItems, items: [item]}
        wrapper = await mountCart()

        expect(wrapper.text()).toContain('Pre-order, verschijnt 1 december 2999')
    })

    it('does not let the quantity go below one', async () => {
        cart = {...cartWithItems, items: [{...cartWithItems.items[0]!, quantity: 1}]}
        wrapper = await mountCart()

        expect(wrapper.find('button[aria-label="Eén minder"]').attributes('disabled')).toBeDefined()
    })

    it('says so when the quantity cannot be changed, for example without enough stock', async () => {
        updateShouldFail = true
        useToast().clear()
        wrapper = await mountCart()

        await wrapper.find('button[aria-label="Eén meer"]').trigger('click')

        await vi.waitFor(() => expect(useToast().toasts.value[0]?.title).toContain('kon niet worden aangepast'))
        expect(wrapper.find('output').text()).toBe('2')
    })

    it('mentions shipping costs only while shipping is not free', async () => {
        wrapper = await mountCart()
        expect(wrapper.text()).toContain('Verzendkosten zie je bij het afrekenen.')
        wrapper.unmount()

        cart = {...cartWithItems, item_total: 100}
        wrapper = await mountCart()
        await vi.waitFor(() => expect(wrapper!.text()).toContain('We verzenden je bestelling gratis.'))
        expect(wrapper.text()).not.toContain('Verzendkosten')
    })

    describe('the note about shipping costs of pre-orders', () => {
        const NOTE = 'krijg je het verschil terug'
        const shipment = (ships_on: string | null, item_total: number) => ({
            id: ships_on ?? 'now',
            ships_on,
            item_total,
            items: [],
            shipping_method: null
        })
        afterEach(() => (shippingPlan = null))

        /** Opens the cart with these shipments and returns its text. */
        async function textWith(...shipments: object[]) {
            shippingPlan = {mode: 'split', moments: ['now'], shipments}
            wrapper = await mountCart()
            return wrapper.text()
        }

        it('is there when shipping a pre-order costs money', async () => {
            expect(await textWith(shipment(null, 20), shipment('2999-12-31', 20))).toContain(NOTE)
        })

        it('is not there without a pre-order', async () => {
            expect(await textWith(shipment(null, 20))).not.toContain(NOTE)
        })

        it('is not there when only the pre-order ships for free', async () => {
            expect(await textWith(shipment(null, 20), shipment('2999-12-31', 100))).not.toContain(NOTE)
        })
    })

    it('shows the empty-cart state when the cart has no items', async () => {
        cart = {...cartWithItems, items: []}
        wrapper = await mountCart()

        expect(wrapper.text().toLowerCase()).toContain('leeg')
    })

    it('removing an item calls the delete endpoint', async () => {
        wrapper = await mountCart()

        await wrapper.find('button[aria-label="Acrylic Zhongli Keychain verwijderen"]').trigger('click')

        await vi.waitFor(() => expect(lastDeletedItemId).toBe('item_1'))
    })

    it('updating the quantity calls the update endpoint', async () => {
        wrapper = await mountCart()

        await wrapper.find('button[aria-label="Eén meer"]').trigger('click')

        await vi.waitFor(() => expect(lastPutBody).toEqual({quantity: 3}))
    })

    it('shows no price when the cart has no currency yet', async () => {
        cart = {...cartWithItems, currency_code: null as unknown as string}
        wrapper = await mountCart()

        expect(wrapper.text()).not.toContain('€')
    })

    it('hides the excl.-VAT row when the cart has not calculated it yet', async () => {
        cart = {...cartWithItems, item_subtotal: null as unknown as number}
        wrapper = await mountCart()

        expect(wrapper.text()).not.toContain('Prijs excl. btw')
    })

    it('applying a valid promo code adds it to the applied list and clears the input', async () => {
        applyShouldFail = false
        wrapper = await mountCart()

        await wrapper.find('#promo-code').setValue('WELCOME10')
        await wrapper.find('form').trigger('submit')

        await vi.waitFor(() => expect(lastPromotionBody).toEqual({code: 'WELCOME10'}))
        await vi.waitFor(() => expect(wrapper!.text()).toContain('WELCOME10'))
        expect((wrapper.find('#promo-code').element as HTMLInputElement).value).toBe('')
    })

    // The server tags a 400 with no Medusa-specific message as {data: {code: 'invalidPromoCode'}}
    // (see server/api/cart/promotions.post.ts), since its own English fallback statusMessage can't
    // be pre-translated; the client must show its own translated message for this code instead.
    it('applying an invalid promo code shows a translated error and keeps the input value', async () => {
        applyShouldFail = true
        applyFailureCode = 'invalidPromoCode'
        wrapper = await mountCart()

        await wrapper.find('#promo-code').setValue('BADCODE')
        await wrapper.find('form').trigger('submit')

        await vi.waitFor(() => expect(wrapper!.text()).toContain('Deze promocode is niet geldig.'))
        expect((wrapper.find('#promo-code').element as HTMLInputElement).value).toBe('BADCODE')
    })

    it('shows the server error message when applying a promo code fails for a reason other than an invalid code', async () => {
        applyShouldFail = true
        applyFailureStatusMessage = 'Could not apply promo code'
        wrapper = await mountCart()

        await wrapper.find('#promo-code').setValue('WELCOME10')
        await wrapper.find('form').trigger('submit')

        await vi.waitFor(() => expect(wrapper!.text()).toContain('Could not apply promo code'))
        expect(wrapper.text()).not.toContain('not valid')
    })

    it('removing an applied code calls the remove endpoint', async () => {
        cart = {...cartWithItems, promotions: [{id: 'promo_1', code: 'WELCOME10'}]}
        wrapper = await mountCart()
        await vi.waitFor(() => expect(wrapper!.text()).toContain('WELCOME10'))

        await wrapper.find('button[aria-label="WELCOME10 verwijderen"]').trigger('click')

        await vi.waitFor(() => expect(lastPromotionBody).toEqual({code: 'WELCOME10'}))
    })

    it('shows an error when removing an applied code fails', async () => {
        removeShouldFail = true
        cart = {...cartWithItems, promotions: [{id: 'promo_1', code: 'WELCOME10'}]}
        wrapper = await mountCart()
        await vi.waitFor(() => expect(wrapper!.text()).toContain('WELCOME10'))

        await wrapper.find('button[aria-label="WELCOME10 verwijderen"]').trigger('click')

        await vi.waitFor(() => expect(wrapper!.text()).toContain('kon niet worden verwijderd'))
        expect(wrapper.text()).toContain('WELCOME10')
    })

    it('forwards the /api/cart response onto the real browser response during SSR', async () => {
        wrapper = await mountCart()

        await vi.waitFor(() => expect(forwardSetCookieMock).toHaveBeenCalledWith(fakeRequestEvent, expect.anything()))
    })

    it('does not show a remove button for an automatically-applied promotion', async () => {
        cart = {...cartWithItems, promotions: [{id: 'promo_1', code: 'AUTO10', is_automatic: true}]}
        wrapper = await mountCart()
        await vi.waitFor(() => expect(wrapper!.text()).toContain('AUTO10'))

        expect(wrapper.find('button[aria-label="AUTO10 verwijderen"]').exists()).toBe(false)
    })
})
