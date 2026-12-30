import {beforeEach, describe, expect, it, vi} from 'vitest'
import type {H3Event} from 'h3'
import {fetchShopRegionId} from '../../server/utils/region'

const medusaFetch = vi.fn()
vi.stubGlobal('medusaFetch', medusaFetch)
const event = {} as H3Event

beforeEach(() => medusaFetch.mockReset())

describe('fetchShopRegionId', () => {
    it('picks the region that sells to the Netherlands, also when it is not the first', async () => {
        medusaFetch.mockResolvedValue({
            regions: [
                {id: 'reg_be', countries: [{iso_2: 'be'}]},
                {id: 'reg_nl', countries: [{iso_2: 'nl'}]}
            ]
        })

        expect(await fetchShopRegionId(event)).toBe('reg_nl')
    })

    it('falls back to the first region', async () => {
        medusaFetch.mockResolvedValue({regions: [{id: 'reg_eu'}]})

        expect(await fetchShopRegionId(event)).toBe('reg_eu')
    })

    it('gives nothing when there are no regions', async () => {
        medusaFetch.mockResolvedValue({regions: []})

        expect(await fetchShopRegionId(event)).toBeUndefined()
    })
})
