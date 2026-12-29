import type {H3Event} from 'h3'
import {wantsMature} from './matureProducts'

/**
 * Asks Medusa's catalog for products. Mature figures are left out unless the visitor asked for them on this page.
 * @param event The incoming H3 event
 * @param path Path below /store/catalog
 * @param query Query params for the catalog; empty ones are left out
 * @returns The catalog's answer
 */
export async function fetchCatalog<T>(event: H3Event, path: string, query: Record<string, unknown> = {}): Promise<T> {
    const given = Object.entries(query).filter(([, value]) => value !== undefined && value !== '')

    try {
        return await medusaFetch<T>(event, `catalog/${path}`, {
            query: {...Object.fromEntries(given), ...(wantsMature(event) ? {include_mature: true} : {})}
        })
    } catch {
        throw createError({statusCode: 502, statusMessage: 'Could not fetch products'})
    }
}
