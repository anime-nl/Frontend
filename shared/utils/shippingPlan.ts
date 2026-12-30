/** The moment for items that are in stock. Every other moment is a release date (YYYY-MM-DD). */
export const SHIPS_NOW = 'now'

export const SHIPPING_MODES = ['together', 'split', 'custom'] as const
/** Everything in one parcel, everything as soon as possible, or chosen per item. */
export type ShippingMode = (typeof SHIPPING_MODES)[number]

export interface ShippingChoice {
    mode: ShippingMode
    /** For `custom`: the moment each line item ships */
    ships_with?: Record<string, string>
}

export interface PlannedShipment {
    /** The moment the shipment leaves: `now` or a release date */
    id: string
    ships_on: string | null
    /** Value of the items with VAT, after discounts. Free shipping counts per shipment */
    item_total: number
    items: {
        id: string
        available_from: string
        /** The moments the customer can choose for this item: its own and every later one */
        can_ship: string[]
    }[]
    shipping_method: {shipping_option_id: string; name: string; amount: number} | null
}

/** How Medusa will ship the cart. See `medusa/src/utils/shipments`. */
export interface ShippingPlan {
    mode: ShippingMode
    /** The different moments the items become available, the first one first */
    moments: string[]
    shipments: PlannedShipment[]
}

export interface ShippingOption {
    id: string
    name: string
    amount: number
}

export interface ShipmentOptions {
    id: string
    options: ShippingOption[]
}

/** One of the orders that were paid together, for the order page. */
export interface OrderInPurchase {
    id: string
    display_id: number
    status: string
    /** Opens the order page without an account */
    token?: string
    /** Null for orders from before split shipping */
    shipment: {
        number: number
        count: number
        ships_on: string | null
        /** Whether items with different release dates wait for each other */
        combined: boolean
    } | null
}
