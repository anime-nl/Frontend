/** The moment for items that are in stock. */
export const SHIPS_NOW = 'now'
/** The moment for items on backorder: nobody knows the date. Every other moment is a release date (YYYY-MM-DD). */
export const SHIPS_LATER = 'later'

export const SHIPPING_MODES = ['together', 'split', 'custom'] as const
/** Everything in one parcel, everything as soon as possible, or chosen per item. */
export type ShippingMode = (typeof SHIPPING_MODES)[number]

export interface ShippingChoice {
    mode: ShippingMode
    /** For `custom`: the moment each line item ships */
    ships_with?: Record<string, string>
}

/** When a shipment leaves. Without a date it ships right away, or once everything is in stock. */
export interface ShipmentTiming {
    ships_on: string | null
    waits_for_stock?: boolean
}

export interface PlannedShipment extends ShipmentTiming {
    /** The moment the shipment leaves: `now`, a release date or `later` */
    id: string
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
    shipped?: boolean
    /** Opens the order page without an account */
    token?: string
    /** Null for orders from before split shipping */
    shipment:
        | (ShipmentTiming & {
              number: number
              count: number
              /** Whether items that become available at different moments wait for each other */
              combined: boolean
          })
        | null
}
