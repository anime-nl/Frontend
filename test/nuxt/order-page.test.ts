import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import {mountSuspended, registerEndpoint} from '@nuxt/test-utils/runtime'
import {createError, getQuery} from 'h3'
import OrderPage from '~/pages/orders/[id].vue'

let orderResponse: unknown
let requestedToken: unknown

registerEndpoint('/api/orders/order_1', (event) => {
    requestedToken = getQuery(event).token
    if (!orderResponse) throw createError({statusCode: 404})
    return orderResponse
})

const baseOrder = {
    id: 'order_1',
    display_id: 42,
    currency_code: 'eur',
    created_at: '2026-10-10T10:00:00Z',
    payment_status: 'captured',
    fulfillment_status: 'shipped',
    item_subtotal: 20,
    shipping_total: 4.95,
    total: 24.95,
    items: [{id: 'item_1', title: 'Pikachu', product_title: 'Pikachu plushie', quantity: 2, total: 20}],
    shipping_address: {
        first_name: 'Jan',
        last_name: 'Jansen',
        address_1: 'Straat 1',
        postal_code: '1234AB',
        city: 'Utrecht'
    }
}

let wrapper: Awaited<ReturnType<typeof mountSuspended>> | undefined

beforeEach(() => {
    orderResponse = {order: baseOrder}
    requestedToken = undefined
})

afterEach(() => {
    wrapper?.unmount()
    vi.restoreAllMocks()
})

async function mountOrderPage() {
    wrapper = await mountSuspended(OrderPage, {route: '/orders/order_1?token=abc'})
    return wrapper
}

describe('order page', () => {
    it('shows the order number, items and total', async () => {
        const page = await mountOrderPage()

        expect(page.text()).toContain('42')
        expect(page.text()).toContain('Pikachu plushie')
        expect(page.text()).toContain('24,95')
    })

    it('passes the link token to the API', async () => {
        await mountOrderPage()

        expect(requestedToken).toBe('abc')
    })

    it('shows the timeline with the shipped step done and delivered current', async () => {
        const page = await mountOrderPage()

        expect(page.find('[data-state="done"]').exists()).toBe(true)
        expect(page.findAll('[data-state="done"]')).toHaveLength(4)
        expect(page.findAll('[data-state="current"]')).toHaveLength(1)
        expect(page.text()).toContain('Bezorgd')
    })

    it('shows the shipping address', async () => {
        const page = await mountOrderPage()

        expect(page.text()).toContain('Straat 1')
        expect(page.text()).toContain('Utrecht')
    })

    it('shows the shipping method', async () => {
        orderResponse = {order: {...baseOrder, shipping_methods: [{id: 'sm_1', name: 'PostNL standaard'}]}}
        const page = await mountOrderPage()

        expect(page.text()).toContain('Verzendmethode')
        expect(page.text()).toContain('PostNL standaard')
    })

    it('shows the shipped date and a track and trace link', async () => {
        const fulfillment = {
            shipped_at: '2026-10-11T09:00:00Z',
            labels: [{tracking_number: '3S123', tracking_url: 'https://track.example/3S123'}]
        }
        orderResponse = {order: {...baseOrder, fulfillments: [fulfillment]}}
        const page = await mountOrderPage()

        expect(page.text()).toContain('Verzonden op')
        expect(page.find('a[href="https://track.example/3S123"]').text()).toBe('Volg je pakket (3S123)')
    })

    it('shows the tracking number as plain text when there is no link', async () => {
        const fulfillment = {shipped_at: '2026-10-11T09:00:00Z', labels: [{tracking_number: '3S123'}]}
        orderResponse = {order: {...baseOrder, fulfillments: [fulfillment]}}
        const page = await mountOrderPage()

        expect(page.text()).toContain('3S123')
        expect(page.find('a[href*="3S123"]').exists()).toBe(false)
    })

    it('starts a return with the order number filled in', async () => {
        const page = await mountOrderPage()

        expect(page.find('a[href="/support/returns?order=42"]').text()).toBe('Retour aanmelden')
    })

    it('hides the shipments section before anything is shipped', async () => {
        orderResponse = {order: {...baseOrder, fulfillments: [{shipped_at: null}]}}
        const page = await mountOrderPage()

        expect(page.text()).not.toContain('Zendingen')
    })

    it('says that an order was cancelled, and no longer when it is expected', async () => {
        const shipment = {number: 1, count: 1, ships_on: '2999-03-31', combined: true}
        orderResponse = {
            order: {...baseOrder, status: 'canceled', fulfillment_status: 'not_fulfilled'},
            purchase: [{id: 'order_1', display_id: 42, status: 'canceled', shipment}]
        }
        const page = await mountOrderPage()

        expect(page.text()).toContain('Deze bestelling is geannuleerd.')
        expect(page.text()).not.toContain('Verwacht vanaf')
        expect(page.find('[data-state]').exists()).toBe(false)
    })

    describe('for an order that is one of two shipments', () => {
        const own = {number: 1, count: 2, ships_on: '2999-03-31', combined: true}
        const other = {
            id: 'order_2',
            display_id: 43,
            status: 'pending',
            token: 'tok2',
            shipment: {number: 2, count: 2, ships_on: '2999-12-31', combined: false}
        }
        const purchase = [{id: 'order_1', display_id: 42, status: 'pending', token: 'abc', shipment: own}, other]

        it('says which one it is, what it waits for, and links to the other order', async () => {
            orderResponse = {order: {...baseOrder, fulfillment_status: 'not_fulfilled'}, purchase}
            const page = await mountOrderPage()

            expect(page.text()).toContain('Zending 1 van 2')
            expect(page.text()).toContain('Verwacht vanaf 31 maart 2999.')
            expect(page.text()).toContain('We bewaren alles voor je')
            expect(page.find('a[href="/orders/order_2?token=tok2"]').text()).toBe('Zending 2 van 2, Bestelling #43')
            expect(page.text()).toContain('Verwacht vanaf 31 december 2999')
        })

        it('no longer says when it is expected once it has shipped', async () => {
            const fulfillments = [{shipped_at: '2999-04-01T09:00:00Z', labels: []}]
            orderResponse = {order: {...baseOrder, fulfillments}, purchase}
            const page = await mountOrderPage()

            expect(page.text()).toContain('Zending 1 van 2')
            expect(page.text()).not.toContain('Verwacht vanaf 31 maart 2999')
        })

        it('says that the other order has shipped, and no longer when it is expected', async () => {
            orderResponse = {order: baseOrder, purchase: [purchase[0], {...other, shipped: true}]}
            const page = await mountOrderPage()

            const link = page.find('a[href="/orders/order_2?token=tok2"]')
            expect(link.element.parentElement!.textContent).toContain('Verzonden')
            expect(page.text()).not.toContain('Verwacht vanaf 31 december 2999')
        })

        it('says when the other order was cancelled', async () => {
            orderResponse = {order: baseOrder, purchase: [purchase[0], {...other, status: 'canceled'}]}
            const page = await mountOrderPage()

            expect(page.text()).toContain('Geannuleerd')
        })
    })

    it('says that a backorder ships once everything is in stock', async () => {
        const shipment = {number: 1, count: 1, ships_on: null, waits_for_stock: true, combined: false}
        orderResponse = {order: baseOrder, purchase: [{id: 'order_1', display_id: 42, status: 'pending', shipment}]}
        const page = await mountOrderPage()

        expect(page.text()).toContain('Zodra alles op voorraad is.')
        expect(page.text()).not.toContain('werkdagen')
    })

    it('shows nothing about shipments for an ordinary order', async () => {
        const shipment = {number: 1, count: 1, ships_on: null, combined: false}
        orderResponse = {order: baseOrder, purchase: [{id: 'order_1', display_id: 42, status: 'pending', shipment}]}
        const page = await mountOrderPage()

        expect(page.text()).not.toContain('Zending')
    })

    it('shows a not found message when the order cannot be loaded', async () => {
        orderResponse = undefined
        const page = await mountOrderPage()

        expect(page.text()).toContain('Bestelling niet gevonden')
    })
})
