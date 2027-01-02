import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import {mountSuspended, registerEndpoint} from '@nuxt/test-utils/runtime'
import type {VueWrapper} from '@vue/test-utils'
import {createError} from 'h3'
import SiteFooter from '~/components/site/footer.vue'
import SiteHeader from '~/components/site/header.vue'

let cart: {items: {quantity: number}[]} | null = null
registerEndpoint('/api/cart', () => ({cart}))

let customer: {email: string; first_name?: string} | null = null
registerEndpoint('/api/account/me', () => {
    if (!customer) throw createError({statusCode: 401})
    return {customer}
})

let wrapper: VueWrapper | undefined

const mountHeader = (route = '/', search = true) => mountSuspended(SiteHeader, {props: {search}, route})

beforeEach(() => {
    clearNuxtData()
    cart = null
    customer = null
})

afterEach(() => wrapper?.unmount())

describe('site header', () => {
    it('links to the sections, pre-orders and support', async () => {
        wrapper = await mountHeader()

        const links = wrapper.findAll('nav a').map((link) => link.attributes('href'))
        expect(links).toEqual([
            '/products/tcg',
            '/products/figures',
            '/products/plush',
            '/products/keychains',
            '/products/misc',
            '/preorders',
            '/support',
            '/account/login'
        ])
    })

    it('marks the section the visitor is in', async () => {
        wrapper = await mountHeader('/products/figures/nendoroids')

        expect(wrapper.find('nav [aria-current="page"]').text()).toBe('Figuren')
    })

    it('counts every unit in the cart', async () => {
        cart = {items: [{quantity: 2}, {quantity: 3}]}
        wrapper = await mountHeader()

        await vi.waitFor(() => expect(wrapper!.find('a[href="/cart"]').text()).toContain('5 artikelen'))
    })

    it('links to the account by name once signed in', async () => {
        customer = {email: 'mies@example.nl', first_name: 'Mies'}
        wrapper = await mountHeader()

        await vi.waitFor(() => expect(wrapper!.find('a[href="/account"]').text()).toBe('Mies'))
    })

    it.each([
        ['/', ' miku ', '/search?q=miku'],
        ['/', '  ', '/search'],
        ['/en', 'miku', '/en/search?q=miku']
    ])('searches from %s for "%s"', async (route, typed, expected) => {
        wrapper = await mountHeader(route)

        await wrapper.find('input[type="search"]').setValue(typed)
        await wrapper.find('form').trigger('submit')

        await vi.waitFor(() => expect(useRouter().currentRoute.value.fullPath).toBe(expected))
    })

    it('leaves out the search field on a page that has its own', async () => {
        wrapper = await mountHeader('/search', false)

        expect(wrapper.find('input').exists()).toBe(false)
    })
})

describe('site footer', () => {
    it('links to the same page in every language and marks the current one', async () => {
        wrapper = await mountSuspended(SiteFooter, {route: '/en/support'})

        const links = wrapper.findAll('a[lang]')
        expect(links.map((link) => link.attributes('href'))).toEqual(['/support', '/en/support', '/de/support'])
        expect(wrapper.find('[aria-current="true"]').text()).toBe('English')
    })
})
