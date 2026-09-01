import * as React from "react"
import type { Order } from "../../universal"

const STUB_ORDER: Order = {
  order_id: 1001,
  customer: { first_name: "Jane", last_name: "Smith", email: "jane@example.com", phone: "555-867-5309" },
  location_name: "Downtown",
  time_requested: new Date("2026-07-04T18:00:00").toISOString(),
  delivery_address: "123 Main St, Chicago IL 60601",
  total: 24000,
  subtotal: 21000,
  tax: 2100,
  tip: 900,
  discount: null,
  items: [
    {
      item_id: "1", name: "Taco Platter", quantity: 20, per_person: true, status: "active", comments: "No shellfish, one guest has a nut allergy",
      components: [
        { id: 1, name: "Chicken", quantity_servings: 2, price_per_serving: 1000, measurement_type: "weight", serving_weight: 4 },
        { id: 2, name: "Rice", quantity_servings: 2, price_per_serving: 1000, measurement_type: "weight", serving_weight: 2 },
        { id: 3, name: "Chips", quantity_servings: 2, price_per_serving: 1000, measurement_type: "units", serving_weight: 2 },
        { id: 4, name: "Salsa", quantity_servings: 2, price_per_serving: 1000, measurement_type: "units", display_unit: "Cups", serving_weight: 2 },
      ],
    },
    { item_id: "2", name: "Chips & Salsa", quantity: 5, per_person: false, status: "active" },
  ],
} as unknown as Order
import { formatPrice, orderRef } from "../../universal"
import {
  EmailCta,
  EmailLayout,
  EmailHighlightRow,
  EmailProse,
  EmailRow,
  EmailSection,
} from "./components"
import { formatInTimeZone } from "date-fns-tz"
import { LOCATION_ORDERING_TIMEZONE } from "../../universal/utils/locationOrderingAvailability"

export const EMAIL_NAME = "Catering Request Received"

export interface CustomerCateringRequestProps {
  franchiseName: string
  primaryColor: string
  /** Absent for a franchise with no zorgo/next site yet — the email still sends, just
   *  without a "View Your Order" link to click. */
  orderUrl?: string
  order: Order
}

export function CustomerCateringRequestEmail({
  franchiseName,
  primaryColor,
  orderUrl,
  order,
}: CustomerCateringRequestProps) {
  const { customer, time_requested, delivery_address, total, items } = order
  const ref = orderRef(order)

  const guestCount = items
    .filter((i) => i.per_person && i.status !== "removed")
    .reduce((sum, i) => sum + i.quantity, 0)

  const menuItems = items.filter((i) => i.status !== "removed")

  return (
    <EmailLayout
      title={`Catering Request Received — #${ref}`}
      preview={`We've received your catering request — #${ref}`}
      label={EMAIL_NAME}
      franchiseName={franchiseName}
      primaryColor={primaryColor}
    >
      <EmailProse
        paragraphs={[
          `Hi ${customer.first_name},`,
          "We've received your catering request and we're reviewing it now. You'll receive an update from us once your order is confirmed.",
          "No payment has been collected yet — your card will only be charged upon confirmation.",
        ]}
      />

      <EmailSection label="Your Request">
        <EmailRow label="Order #" value={`#${ref}`} />
        {order.location_name ? (
          <EmailRow label="Location" value={order.location_name} />
        ) : null}
        {time_requested ? (
          <EmailRow
            label="Event Date"
            value={`${formatInTimeZone(new Date(time_requested), LOCATION_ORDERING_TIMEZONE, "EEEE, MMMM d, yyyy")} at ${formatInTimeZone(new Date(time_requested), LOCATION_ORDERING_TIMEZONE, "h:mm a")}`}
          />
        ) : null}
        {guestCount > 0 ? (
          <EmailRow label="Guests" value={`${guestCount} guests`} />
        ) : null}
        {delivery_address ? (
          <EmailRow label="Delivery To" value={delivery_address} />
        ) : null}
        {total != null ? (
          <EmailHighlightRow label="Estimated Total" value={formatPrice(total)} variant="neutral" />
        ) : null}
      </EmailSection>

      <EmailSection label="Items">
        {menuItems.map((item, i) => (
          <EmailRow
            key={item.item_id ?? i}
            label={item.name}
            value={`${item.quantity} serving${item.quantity !== 1 ? "s" : ""}`}
            note={item.comments || undefined}
            last={i === menuItems.length - 1}
          />
        ))}
      </EmailSection>

      {orderUrl && <EmailCta label="View Your Order" href={orderUrl} color={primaryColor} />}
    </EmailLayout>
  )
}

export default function Preview() {
  return (
    <CustomerCateringRequestEmail
      franchiseName="Zestia"
      primaryColor="#e85d26"
      orderUrl="https://gozestia.com/order/1001?token=preview"
      order={STUB_ORDER}
    />
  )
}
