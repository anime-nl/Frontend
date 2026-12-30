import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import {mountSuspended, registerEndpoint} from '@nuxt/test-utils/runtime'
import FreeShippingBar from '~/components/cart/freeShippingBar.vue'

let itemTotal = 0
let shipmentTotals: number[] | undefined
registerEndpoint('/api/cart', () => ({
    cart: {id: 'cart_1', currency_code: 'eur', items: [], item_total: itemTotal},
    shipping_plan: shipmentTotals && {shipments: shipmentTotals.map((item_total) => ({item_total}))}
}))

let freeShippingFrom = 100
registerEndpoint('/api/free-shipping', () => ({from: freeShippingFrom}))

let wrapper: Awaited<ReturnType<typeof mountSuspended>> | undefined

const mountBar = async (total: number) => {
    itemTotal = total
    const bar = await mountSuspended(FreeShippingBar)
    wrapper = bar
    await vi.waitFor(() => expect(bar.find('[role="progressbar"]').exists()).toBe(true))
    return bar
}

beforeEach(() => {
    shipmentTotals = undefined
    freeShippingFrom = 100
    clearNuxtData()
})
afterEach(() => wrapper?.unmount())

describe('free shipping bar', () => {
    it('says how much more to spend and fills up along the way', async () => {
        const bar = await mountBar(80.05)

        expect(bar.text().replaceAll('\u00A0', ' ')).toContain('Besteed nog € 19,95 voor gratis verzending')
        expect(bar.find('[role="progressbar"]').attributes('aria-valuenow')).toBe('80.05')
    })

    it.each([100, 250])('is full and says shipping is free at %d euros', async (total) => {
        const bar = await mountBar(total)

        expect(bar.text()).toContain('We verzenden je bestelling gratis.')
        expect(bar.find('[role="progressbar"]').attributes('aria-valuenow')).toBe('100')
    })

    it('follows the amount that is set in Medusa', async () => {
        freeShippingFrom = 75
        const bar = await mountBar(60)

        await vi.waitFor(() => expect(bar.find('[role="progressbar"]').attributes('aria-valuemax')).toBe('75'))
        expect(bar.text().replaceAll('\u00A0', ' ')).toContain('Besteed nog € 15,00 voor gratis verzending')
    })

    it('counts per shipment: two shipments of 50 euros are not free', async () => {
        shipmentTotals = [50, 50]
        const bar = await mountBar(100)

        const bars = bar.findAll('[role="progressbar"]')
        expect(bars.map((element) => element.attributes('aria-valuenow'))).toEqual(['50', '50'])
        expect(bars[1]!.attributes('aria-label')!.replaceAll('\u00A0', ' ')).toBe(
            'Zending 2 van 2: Besteed nog € 50,00 voor gratis verzending'
        )
    })

    it('says which shipment is free', async () => {
        shipmentTotals = [20, 120]
        const bar = await mountBar(140)

        expect(bar.findAll('[role="progressbar"]')[1]!.attributes('aria-label')).toBe(
            'Zending 2 van 2: Deze zending verzenden we gratis.'
        )
    })
})
