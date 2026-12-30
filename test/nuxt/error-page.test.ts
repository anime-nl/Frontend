import {afterEach, describe, expect, it} from 'vitest'
import {mountSuspended, registerEndpoint} from '@nuxt/test-utils/runtime'
import type {NuxtError} from '#app'
import ErrorPage from '~/error.vue'

registerEndpoint('/api/cart', () => ({cart: null}))

let wrapper: Awaited<ReturnType<typeof mountSuspended>> | undefined

const mountError = (statusCode: number) =>
    mountSuspended(ErrorPage, {props: {error: {statusCode, statusMessage: 'Internal detail'} as NuxtError}})

afterEach(() => wrapper?.unmount())

describe('error page', () => {
    it('says that a page does not exist', async () => {
        wrapper = await mountError(404)

        expect(wrapper.find('h1').text()).toBe(useNuxtApp().$i18n.t('error.notFoundTitle'))
    })

    it('gives the support address for other errors, without technical details', async () => {
        wrapper = await mountError(500)

        expect(wrapper.find('main').text()).toContain('info@animenl.nl')
        expect(wrapper.text()).not.toContain('Internal detail')
    })
})
