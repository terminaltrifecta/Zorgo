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
import { formatPrice } from "../../universal"
import {
  EmailCta,
  EmailLayout,
  EmailHighlightRow,
  EmailInvoiceRow,
  EmailProse,
  EmailRow,
  EmailSection,
} from "./components"
import { formatInTimeZone } from "date-fns-tz"
import { LOCATION_ORDERING_TIMEZONE } from "../../universal/utils/locationOrderingAvailability"

export const EMAIL_NAME = "Catering Order Confirmed"

export interface CustomerCateringConfirmedProps {
  franchiseName: string
  primaryColor: string
  /** Absent for a franchise with no zorgo/next site yet — the email still sends, just
   *  without a "View Your Order" link to click. */
  orderUrl?: string
  order: Order
}

export function CustomerCateringConfirmedEmail({
  franchiseName,
  primaryColor,
  orderUrl,
  order,
}: CustomerCateringConfirmedProps) {
  const {
    customer,
    order_id,
    time_requested,
    delivery_address,
    subtotal,
    tax,
    total,
    tip,
    discount,
    items,
  } = order

  const guestCount = items
    .filter((i) => i.per_person && i.status !== "removed")
    .reduce((sum, i) => sum + i.quantity, 0)

  const menuItems = items.filter((i) => i.status !== "removed")

  return (
    <EmailLayout
      title={`Your Catering Order is Confirmed — #${order_id}`}
      preview={`Your catering order #${order_id} has been confirmed!`}
      label={EMAIL_NAME}
      franchiseName={franchiseName}
      primaryColor={primaryColor}
      subheader="Your order has been confirmed!"
    >

      <EmailProse
        paragraphs={[
          `Hi ${customer.first_name},`,
          "Your catering order has been confirmed! We're excited to be part of your event. Your card on file has been charged for the amount below.",
        ]}
      />

      <EmailSection label="Order Details">
        <EmailRow label="Order #" value={`#${order_id}`} />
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
          <EmailRow label="Delivery To" value={delivery_address} last />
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

      <EmailSection label="Payment">
        {subtotal != null ? (
          <EmailInvoiceRow label="Subtotal" amount={formatPrice(subtotal)} />
        ) : null}
        {discount != null ? (
          <EmailInvoiceRow label="Discount" amount={`−${formatPrice(discount)}`} accent />
        ) : null}
        {tax != null ? (
          <EmailInvoiceRow label="Sales Tax" amount={formatPrice(tax)} />
        ) : null}
        {tip != null ? (
          <EmailInvoiceRow label="Tip" amount={formatPrice(tip)} />
        ) : null}
        {total != null ? (
          <EmailHighlightRow label="Charged" value={formatPrice(total)} />
        ) : null}
      </EmailSection>

      {orderUrl && <EmailCta label="View Your Order" href={orderUrl} color={primaryColor} />}
    </EmailLayout>
  )
}

export default function Preview() {
  return (
    <CustomerCateringConfirmedEmail
      franchiseName="Zestia"
      primaryColor="#e85d26"
      orderUrl="https://gozestia.com/order/1001?token=preview"
      order={STUB_ORDER}
    />
  )
}
