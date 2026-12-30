import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import {mountSuspended, registerEndpoint} from '@nuxt/test-utils/runtime'
import type {VueWrapper} from '@vue/test-utils'
import {getQuery} from 'h3'
import PreordersPage from '~/pages/preorders/index.vue'
import {catalogProduct} from '../fixtures/catalogProduct'

const july = {month: '2027-07', count: 9, products: [catalogProduct({id: 'prod_july', title: 'July Figure'})]}
const august = {month: '2027-08', count: 1, products: [catalogProduct({id: 'prod_august', title: 'August Figure'})]}

let months: (typeof july)[] = []
let monthRequest: Record<string, unknown> | undefined
registerEndpoint('/api/catalog/preorders', () => ({months, hidden_mature: 0}))
registerEndpoint('/api/catalog/products', (event) => {
    monthRequest = getQuery(event)
    return {products: july.products, count: 9, limit: 24, offset: 0, hidden_mature: 0}
})

let wrapper: VueWrapper | undefined

beforeEach(() => {
    clearNuxtData()
    months = [july, august]
    monthRequest = undefined
})

afterEach(() => wrapper?.unmount())

describe('pre-orders page', () => {
    it('groups the pre-orders by release month', async () => {
        wrapper = await mountSuspended(PreordersPage, {route: '/preorders'})

        expect(wrapper.findAll('h2').map((heading) => heading.text())).toEqual(['juli 2027', 'augustus 2027'])
        expect(wrapper.text()).toContain('July Figure')
        expect(wrapper.text()).toContain('August Figure')
    })

    it('links to the whole month only when there is more to see', async () => {
        wrapper = await mountSuspended(PreordersPage, {route: '/preorders'})

        const links = wrapper.findAll('a').map((link) => link.attributes('href'))
        expect(links).toContain('/preorders?month=2027-07')
        expect(links).not.toContain('/preorders?month=2027-08')
    })

    it('shows one month in full after choosing it', async () => {
        wrapper = await mountSuspended(PreordersPage, {route: '/preorders'})

        const july = wrapper.findAll('button').find((button) => button.text() === 'juli 2027')!
        await july.trigger('click')

        await vi.waitFor(() => expect(monthRequest).toMatchObject({release_month: '2027-07'}))
        await vi.waitFor(() => expect(wrapper!.text()).not.toContain('August Figure'))
    })

    it('ignores a month without pre-orders in the url', async () => {
        wrapper = await mountSuspended(PreordersPage, {route: '/preorders?month=1999-01'})

        expect(wrapper.text()).toContain('August Figure')
    })

    it('says so when there are no pre-orders', async () => {
        months = []
        wrapper = await mountSuspended(PreordersPage, {route: '/preorders'})

        expect(wrapper.text()).toContain(useNuxtApp().$i18n.t('preorders.empty'))
    })
})
