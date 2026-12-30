import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import {mountSuspended, registerEndpoint} from '@nuxt/test-utils/runtime'
import {createError, readBody} from 'h3'
import CatalogCard from '~/components/catalog/card.vue'
import {catalogProduct} from '../fixtures/catalogProduct'

let addedItem: unknown
let addingFails = false
registerEndpoint('/api/cart', () => ({cart: null}))
registerEndpoint('/api/cart/items', {
    method: 'POST',
    handler: async (event) => {
        addedItem = await readBody(event)
        if (addingFails) throw createError({statusCode: 400})
        return {cart: null}
    }
})

let wrapper: Awaited<ReturnType<typeof mountCard>> | undefined

const mountCard = (changes: Parameters<typeof catalogProduct>[0] = {}, route = '/') =>
    mountSuspended(CatalogCard, {props: {product: catalogProduct(changes)}, route})
const text = () => wrapper!.text().replaceAll('\u00A0', ' ')

beforeEach(() => {
    addedItem = undefined
    addingFails = false
    useToast().clear()
})

afterEach(() => wrapper?.unmount())

describe('product card', () => {
    it('shows the series, title and price', async () => {
        wrapper = await mountCard()

        expect(text()).toContain('Neon Genesis Evangelion')
        expect(text()).toContain('Pocket Plush Asuka')
        expect(text()).toContain('€ 13,99')
    })

    it.each([
        ['/', '/product/prod_1'],
        ['/en', '/en/product/prod_1']
    ])('links to the product in the language of %s', async (route, href) => {
        wrapper = await mountCard({}, route)

        expect(wrapper.find('a').attributes('href')).toBe(href)
    })

    it.each([
        [{availability: 'in_stock', stock: 3}, '3 op voorraad'],
        [{availability: 'in_stock', stock: null}, 'Op voorraad'],
        [{availability: 'preorder', stock: null, release_date: '2027-08-31'}, 'Pre-order, augustus 2027'],
        [{availability: 'sold_out', stock: null}, 'Niet op voorraad']
    ] as const)('says how available %o is', async (changes, status) => {
        wrapper = await mountCard(changes)

        expect(text()).toContain(status)
    })

    it('shows the regular price next to a sale price', async () => {
        wrapper = await mountCard({price: 10, original_price: 13.99})

        expect(wrapper.find('s').text()).toContain('13,99')
        expect(text()).toContain('€ 10,00')
    })

    it('says so when there is no price, and cannot be bought then', async () => {
        wrapper = await mountCard({price: null, original_price: null})

        expect(text()).toContain('Prijs niet beschikbaar')
        expect(wrapper.find('button').exists()).toBe(false)
    })

    it('has no buy button when a variant has to be chosen first', async () => {
        wrapper = await mountCard({variant_id: null})

        expect(wrapper.find('button').exists()).toBe(false)
    })

    it('shows a placeholder without a photo', async () => {
        wrapper = await mountCard({thumbnail: null})

        expect(wrapper.find('img').exists()).toBe(false)
    })

    it('fills the frame with a photo of a figure, but shows other products whole', async () => {
        wrapper = await mountCard({type: 'Figures'})
        expect(wrapper.find('img').classes()).toContain('object-cover')
        wrapper.unmount()

        wrapper = await mountCard({type: 'TCG'})
        expect(wrapper.find('img').classes()).toContain('object-contain')
    })

    it('puts one in the cart and says so', async () => {
        wrapper = await mountCard()

        await wrapper.find('button').trigger('click')

        await vi.waitFor(() => expect(useToast().toasts.value[0]?.title).toBe('Toegevoegd aan je mandje'))
        expect(addedItem).toEqual({variant_id: 'variant_1', quantity: 1})
    })

    it('says so when adding it fails', async () => {
        addingFails = true
        wrapper = await mountCard()

        await wrapper.find('button').trigger('click')

        await vi.waitFor(() => expect(useToast().toasts.value[0]?.color).toBe('error'))
    })
})
