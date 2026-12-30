import {afterAll, describe, expect, it} from 'vitest'
import {$fetch, setup} from '@nuxt/test-utils/e2e'
import {startFakeMedusa} from '../helpers/fakeMedusa'

const medusa = await startFakeMedusa([])
afterAll(() => medusa.stop())

await setup({server: true, env: {NUXT_MEDUSA_SERVER_URL: medusa.url, NUXT_MEDUSA_PUBLISHABLE_KEY: 'pk_test'}})

describe('the amount for free shipping', () => {
    it.each([
        ['/', /vanaf €\s75(?!\d)/],
        ['/en/support', /€75(?!\d)/]
    ])('is the one from Medusa when %s arrives in the browser', async (path, amount) => {
        const html = await $fetch<string>(path)

        expect(html).toMatch(amount)
        expect(html).not.toMatch(/€\s?100(?!\d)/)
    })
})
