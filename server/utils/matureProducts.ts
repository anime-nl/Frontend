import type {H3Event} from 'h3'

/**
 * @param event The incoming H3 event
 * @returns Whether the visitor asked to see mature figures on the page this request is for
 */
export const wantsMature = (event: H3Event) => getQuery(event).mature === 'true'
