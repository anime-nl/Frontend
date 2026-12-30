import {formatReleaseDate} from '#shared/utils/preorder'
import type {ShipmentTiming} from '#shared/utils/shippingPlan'

/**
 * The texts that describe a shipment, so the cart, checkout and order pages say the same.
 * @returns `nameOf` for "Zending 1 van 2" and `whenOf` for when it ships
 */
export function useShipmentTexts() {
    const {t, localeProperties} = useI18n()

    /**
     * @param number Which shipment it is, starting at 1
     * @param count How many shipments there are
     * @returns The name of the shipment, e.g. "Zending 1 van 2"
     */
    const nameOf = (number: number, count: number) => t('shipments.name', {number, count})

    /**
     * @param shipment A shipment
     * @returns When it ships, e.g. "Verwacht vanaf 31 januari 2027"
     */
    const whenOf = ({ships_on, waits_for_stock}: ShipmentTiming) => {
        if (waits_for_stock) return t('shipments.shipsLater')
        return ships_on
            ? t('shipments.shipsOn', {date: formatReleaseDate(ships_on, localeProperties.value.language!)})
            : t('shipments.shipsNow')
    }

    return {nameOf, whenOf}
}
