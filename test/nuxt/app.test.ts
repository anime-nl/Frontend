import {afterEach, describe, expect, it} from 'vitest'
import {mountSuspended, registerEndpoint} from '@nuxt/test-utils/runtime'
import {createError} from 'h3'
import App from '~/app.vue'

registerEndpoint('/api/cart', () => ({cart: null}))
registerEndpoint('/api/account/me', () => {
    throw createError({statusCode: 401})
})
registerEndpoint('/api/regions', () => ({regions: [{id: 'reg_nl'}]}))
registerEndpoint('/api/products', () => ({products: [], count: 0}))

let wrapper: Awaited<ReturnType<typeof mountSuspended>> | undefined

afterEach(() => {
    wrapper?.unmount()
})

describe('app', () => {
    it('shows the header and footer around the page', async () => {
        wrapper = await mountSuspended(App, {attachTo: document.body, route: '/'})

        expect(wrapper.find('header a[href="/support"]').exists()).toBe(true)
        expect(wrapper.find('footer a[href="/support/orders"]').exists()).toBe(true)
    })

    it('starts with a link to skip the menu', async () => {
        wrapper = await mountSuspended(App, {attachTo: document.body, route: '/'})

        const target = wrapper.find('a').attributes('href')!
        expect(wrapper.find('a').text()).toBe('Naar de inhoud')
        expect(wrapper.find(target).element.tagName).toBe('MAIN')
    })
})
