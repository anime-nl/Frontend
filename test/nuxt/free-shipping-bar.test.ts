import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import {mountSuspended, registerEndpoint} from '@nuxt/test-utils/runtime'
import FreeShippingBar from '~/components/cart/freeShippingBar.vue'

let itemTotal = 0
registerEndpoint('/api/cart', () => ({cart: {id: 'cart_1', currency_code: 'eur', items: [], item_total: itemTotal}}))

let wrapper: Awaited<ReturnType<typeof mountSuspended>> | undefined

const mountBar = async (total: number) => {
    itemTotal = total
    const bar = await mountSuspended(FreeShippingBar)
    wrapper = bar
    await vi.waitFor(() => expect(bar.find('[role="progressbar"]').exists()).toBe(true))
    return bar
}

beforeEach(() => clearNuxtData())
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
})
