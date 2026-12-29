import {MATURE_COOKIE} from '#shared/utils/mature'

const ONE_YEAR_S = 365 * 24 * 60 * 60

/**
 * The visitor's choice to see mature figures or not. Only the choice to keep them hidden is saved. Showing them
 * lasts until the page is loaded again, so nobody finds them on screen because of an earlier visitor's choice.
 * @returns Whether mature figures are shown now, whether the visitor chose to keep them hidden, the query param that
 * asks the server for them, and functions to show or hide them
 */
export function useMatureChoice() {
    const shown = useState('mature-shown', () => false)
    const saved = useCookie<string | null>(MATURE_COOKIE, {
        default: () => null,
        maxAge: ONE_YEAR_S,
        sameSite: 'lax'
    })

    /** Shows mature figures for now, without saving that. */
    function show() {
        shown.value = true
    }

    /** Hides mature figures, and remembers not to ask again. */
    function hide() {
        shown.value = false
        saved.value = 'hide'
    }

    return {
        shown,
        rejected: computed(() => saved.value === 'hide'),
        matureQuery: computed(() => (shown.value ? {mature: 'true'} : {})),
        show,
        hide
    }
}
