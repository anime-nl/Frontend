import type {H3Event} from 'h3'
import {MATURE_COOKIE} from '#shared/utils/mature'

/**
 * @param event The incoming H3 event
 * @returns Whether the visitor asked to see mature figures
 */
export const wantsMature = (event: H3Event) => getCookie(event, MATURE_COOKIE) === 'show'
