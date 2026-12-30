import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import {mountSuspended, registerEndpoint} from '@nuxt/test-utils/runtime'
import type {VueWrapper} from '@vue/test-utils'
import {createError} from 'h3'
import IndexPage from '~/pages/index.vue'
import {catalogProduct} from '../fixtures/catalogProduct'

let medusaIsDown = false
/**
 * @param answer What Medusa answers when it works
 * @returns The answer, or an error while Medusa is down
 */
const unlessDown =
    <T>(answer: T) =>
    () => {
        if (medusaIsDown) throw createError({statusCode: 502})
        return answer
    }

registerEndpoint(
    '/api/catalog/products',
    unlessDown({products: [catalogProduct()], count: 1, limit: 8, offset: 0, hidden_mature: 0})
)
registerEndpoint(
    '/api/catalog/preorders',
    unlessDown({
        months: [{month: '2027-07', count: 1, products: [catalogProduct({id: 'prod_2', title: 'July Figure'})]}],
        hidden_mature: 0
    })
)
registerEndpoint('/api/catalog/series', unlessDown({series: [{name: 'Hatsune Miku', count: 28}]}))

let wrapper: VueWrapper | undefined

beforeEach(() => {
    clearNuxtData()
    medusaIsDown = false
})

afterEach(() => wrapper?.unmount())

describe('home page', () => {
    it('sets a page title and meta description for search engines', async () => {
        wrapper = await mountSuspended(IndexPage, {route: '/'})

        await vi.waitFor(() => expect(document.title).toBe('Anime figuren, knuffels en kaarten | AnimeNL'))
        expect(document.querySelector('meta[name="description"]')?.getAttribute('content')).toBeTruthy()
    })

    it('shows what is in stock and the pre-orders per month', async () => {
        wrapper = await mountSuspended(IndexPage, {route: '/'})

        expect(wrapper.find('#in-stock').text()).toContain('Pocket Plush Asuka')
        expect(wrapper.text()).toContain('juli 2027')
        expect(wrapper.text()).toContain('July Figure')
    })

    it('links to every section, to series and to all pre-orders', async () => {
        wrapper = await mountSuspended(IndexPage, {route: '/'})

        const links = wrapper.findAll('a').map((link) => link.attributes('href'))
        for (const path of ['tcg', 'figures', 'plush', 'keychains']) expect(links).toContain(`/products/${path}`)
        expect(links).toContain('/search?tag=Hatsune+Miku')
        expect(links).toContain('/preorders')
    })

    it('mentions free shipping at the top and in the service bar', async () => {
        wrapper = await mountSuspended(IndexPage, {route: '/'})
        const textOf = (selector: string) => wrapper!.find(selector).text().replaceAll('\u00A0', ' ')

        expect(textOf('.bg-azure')).toContain('Gratis verzending vanaf € 100')
        expect(textOf('.bg-sun ul')).toContain('Gratis verzending')
    })

    it('still shows the shop when the products cannot be loaded', async () => {
        medusaIsDown = true
        wrapper = await mountSuspended(IndexPage, {route: '/'})

        expect(wrapper.find('h1').exists()).toBe(true)
        expect(wrapper.find('#in-stock').exists()).toBe(false)
    })
})
