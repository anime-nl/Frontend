import {MATURE_COOKIE, type MatureChoice} from '#shared/utils/mature'

const ONE_YEAR_S = 365 * 24 * 60 * 60

/**
 * The visitor's choice to see mature figures or not. Kept in a cookie, because the server leaves the figures out
 * of the first page it renders.
 * @returns The choice (null until the visitor made one), and functions to show or hide mature figures
 */
export function useMatureChoice() {
    const choice = useCookie<MatureChoice | null>(MATURE_COOKIE, {
        default: () => null,
        maxAge: ONE_YEAR_S,
        sameSite: 'lax'
    })

    /**
     * Saves the choice. Loads the page again when that changes which products it shows.
     * @param value The visitor's new choice
     */
    async function choose(value: MatureChoice) {
        const changesProducts = (choice.value === 'show') !== (value === 'show')
        choice.value = value
        if (!changesProducts) return

        // The cookie is written after Vue's next update
        await nextTick()
        reloadNuxtApp({force: true})
    }

    return {choice, show: () => choose('show'), hide: () => choose('hide')}
}
