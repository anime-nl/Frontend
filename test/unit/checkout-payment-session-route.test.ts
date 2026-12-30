import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import type {H3Event} from 'h3'

const medusaFetch = vi.fn()
const getCookie = vi.fn()
let body: unknown
const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})

beforeEach(() => {
    body = {total: 26.75}
    vi.stubGlobal('readBody', async () => body)
    vi.stubGlobal('defineEventHandler', (handler: unknown) => handler)
    vi.stubGlobal('createError', (input: object) => Object.assign(new Error(), input))
    vi.stubGlobal('medusaFetch', medusaFetch)
    vi.stubGlobal('getCookie', getCookie)
})

afterEach(() => {
    vi.unstubAllGlobals()
    medusaFetch.mockReset()
    getCookie.mockReset()
    consoleError.mockClear()
})

async function callRoute() {
    const {default: handler} = await import('../../server/api/checkout/payment-session.post')
    return (handler as (event: H3Event) => Promise<unknown>)({} as H3Event)
}

describe('POST /api/checkout/payment-session', () => {
    it('requires an existing cart', async () => {
        getCookie.mockReturnValue(undefined)

        await expect(callRoute()).rejects.toMatchObject({statusCode: 400, statusMessage: 'No cart'})
        expect(medusaFetch).not.toHaveBeenCalled()
    })

    it('requires a shipping method for every shipment', async () => {
        getCookie.mockReturnValue('cart_1')
        medusaFetch.mockRejectedValueOnce(Object.assign(new Error(), {statusCode: 400}))

        await expect(callRoute()).rejects.toMatchObject({statusCode: 400, statusMessage: 'Cart has no shipping method'})
        expect(medusaFetch).toHaveBeenCalledTimes(1)
    })

    it('does not start a payment when the shipping costs cannot be calculated', async () => {
        getCookie.mockReturnValue('cart_1')
        medusaFetch.mockRejectedValueOnce(new Error('medusa unreachable'))

        await expect(callRoute()).rejects.toMatchObject({statusCode: 502, statusMessage: 'Could not start payment'})
        expect(medusaFetch).toHaveBeenCalledTimes(1)
    })

    it('prices the shipments again, creates a Mollie payment session and returns its redirect url', async () => {
        getCookie.mockReturnValue('cart_1')
        medusaFetch
            .mockResolvedValueOnce({shipping_plan: {}})
            .mockResolvedValueOnce({cart: {id: 'cart_1', total: 26.75}})
            .mockResolvedValueOnce({payment_collection: {id: 'pay_col_1'}})
            .mockResolvedValueOnce({
                payment_collection: {
                    id: 'pay_col_1',
                    payment_sessions: [
                        {
                            provider_id: 'pp_mollie-hosted-checkout_mollie',
                            data: {_links: {checkout: {href: 'https://mollie.example/checkout/abc'}}}
                        }
                    ]
                }
            })

        await expect(callRoute()).resolves.toEqual({redirect_url: 'https://mollie.example/checkout/abc'})
        expect(medusaFetch).toHaveBeenNthCalledWith(1, expect.anything(), 'carts/cart_1/shipping-plan/methods', {
            method: 'POST',
            body: {}
        })
        expect(medusaFetch).toHaveBeenNthCalledWith(3, expect.anything(), 'payment-collections', {
            method: 'POST',
            body: {cart_id: 'cart_1'}
        })
        expect(medusaFetch).toHaveBeenNthCalledWith(
            4,
            expect.anything(),
            'payment-collections/pay_col_1/payment-sessions',
            {
                method: 'POST',
                body: {
                    provider_id: 'pp_mollie-hosted-checkout_mollie',
                    data: {
                        description: expect.stringMatching(/^AnimeNL bestelling /),
                        metadata: expect.objectContaining({cart_id: 'cart_1'}),
                        return_path: '/checkout/return'
                    }
                }
            }
        )
    })

    it.each([
        ['en', '/en/checkout/return'],
        ['nl', '/checkout/return'],
        ['//evil.example', '/checkout/return']
    ])('lets Mollie send a visitor who reads %s back to %s', async (locale, returnPath) => {
        body = {total: 26.75, locale}
        getCookie.mockReturnValue('cart_1')
        medusaFetch
            .mockResolvedValueOnce({shipping_plan: {}})
            .mockResolvedValueOnce({cart: {id: 'cart_1', total: 26.75}})
            .mockResolvedValueOnce({payment_collection: {id: 'pay_col_1'}})
            .mockResolvedValueOnce({
                payment_collection: {
                    payment_sessions: [
                        {
                            provider_id: 'pp_mollie-hosted-checkout_mollie',
                            data: {_links: {checkout: {href: 'https://mollie.example/checkout/abc'}}}
                        }
                    ]
                }
            })

        await callRoute()

        expect(medusaFetch.mock.calls[3]![2].body.data.return_path).toBe(returnPath)
    })

    it.each([{total: 21.8}, {}, undefined])(
        'starts no payment when the visitor saw another total (%j)',
        async (seen) => {
            body = seen
            getCookie.mockReturnValue('cart_1')
            medusaFetch
                .mockResolvedValueOnce({shipping_plan: {}})
                .mockResolvedValueOnce({cart: {id: 'cart_1', total: 26.75}})

            await expect(callRoute()).rejects.toMatchObject({statusCode: 409, statusMessage: 'The total has changed'})
            expect(medusaFetch).toHaveBeenCalledTimes(2)
        }
    )

    it('fails with 502 when Medusa errors creating the payment session', async () => {
        getCookie.mockReturnValue('cart_1')
        medusaFetch
            .mockResolvedValueOnce({shipping_plan: {}})
            .mockResolvedValueOnce({cart: {id: 'cart_1', total: 26.75}})
            .mockRejectedValueOnce(new Error('medusa unreachable'))

        await expect(callRoute()).rejects.toMatchObject({statusCode: 502, statusMessage: 'Could not start payment'})
    })

    it('fails with 502 when the provider response has no redirect url', async () => {
        getCookie.mockReturnValue('cart_1')
        medusaFetch
            .mockResolvedValueOnce({shipping_plan: {}})
            .mockResolvedValueOnce({cart: {id: 'cart_1', total: 26.75}})
            .mockResolvedValueOnce({payment_collection: {id: 'pay_col_1'}})
            .mockResolvedValueOnce({
                payment_collection: {
                    id: 'pay_col_1',
                    payment_sessions: [{provider_id: 'pp_mollie-hosted-checkout_mollie', data: {}}]
                }
            })

        await expect(callRoute()).rejects.toMatchObject({
            statusCode: 502,
            statusMessage: 'Payment provider did not return a redirect URL'
        })
    })
})
