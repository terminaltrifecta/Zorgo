import * as React from "react"
import { Link } from "@react-email/components"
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
      item_id: "1", name: "Taco Platter", quantity: 20, per_person: true, status: "active", comments: "No shellfish, one guest has a nut allergy", components: [
        { id: 1, name: "Chicken", quantity_servings: 2, price_per_serving: 1000, measurement_type: "weight", serving_weight: 4.25 },
        { id: 2, name: "Rice", quantity_servings: 2, price_per_serving: 1000, measurement_type: "weight", serving_weight: 2 },
        { id: 3, name: "Chips", quantity_servings: 2, price_per_serving: 1000, measurement_type: "units", serving_weight: 2 },
        { id: 4, name: "Salsa", quantity_servings: 2, price_per_serving: 1000, measurement_type: "units", display_unit: "Cups", serving_weight: 2 },
      ]
    },
    { item_id: "2", name: "Chips & Salsa", quantity: 5, per_person: false, status: "active" },
  ],
} as unknown as Order

import { getOrderComponentBreakdown, formatPrice, formatPhone, orderRef } from "../../universal"
import {
  EmailLayout,
  EmailComponentBreakdown,
  EmailCta,
  EmailHighlightRow,
  EmailInvoiceRow,
  EmailProse,
  EmailRow,
  EmailSection,
} from "./components"
import { formatInTimeZone } from "date-fns-tz"
import { LOCATION_ORDERING_TIMEZONE } from "../../universal/utils/locationOrderingAvailability"

export const EMAIL_NAME = "Catering Request";

export interface FranchiseCateringRequestProps {
  franchiseName: string
  primaryColor: string
  confirmUrl: string
  order: Order
}

export function FranchiseCateringRequestEmail({
  franchiseName,
  primaryColor,
  confirmUrl,
  order,
}: FranchiseCateringRequestProps) {
  const { customer, time_requested, delivery_address, subtotal, tax, total, tip, discount } = order
  const components = getOrderComponentBreakdown(order)

  const guestCount = order.items
    .filter((i) => i.per_person && i.status !== "removed")
    .reduce((sum, i) => sum + i.quantity, 0)

  const menuItems = order.items.filter((i) => i.status !== "removed")

  const emailLink = customer.email ? (
    <Link href={`mailto:${customer.email}`} style={{ color: primaryColor, textDecoration: "none" }}>
      {customer.email}
    </Link>
  ) : null

  const phoneLink = customer.phone ? (
    <Link href={`tel:${customer.phone}`} style={{ color: primaryColor, textDecoration: "none" }}>
      {formatPhone(customer.phone)}
    </Link>
  ) : null

  return (
    <EmailLayout
      title={`New Catering Request — #${orderRef(order)}`}
      preview={`New catering request from ${customer.first_name}${customer.last_name ? ` ${customer.last_name}` : ""}`}
      label={EMAIL_NAME}
      franchiseName={order.location_name ?? franchiseName}
      primaryColor={primaryColor}
      order={order}
    >
      <EmailProse
        paragraphs={[
          "A new catering request has been submitted. Review the details below and confirm when you're ready to proceed — the customer's card will be charged upon confirmation.",
          "A catering preparation breakdown has been attached to this email.",
        ]}
      />

      <EmailSection label="Customer">
        <EmailRow label="Name" value={`${customer.first_name}${customer.last_name ? ` ${customer.last_name}` : ""}`} />
        <EmailRow label="Email" value={emailLink} />
        <EmailRow label="Phone" value={phoneLink} last />
      </EmailSection>

      <EmailSection label="Order Details">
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
          <EmailRow label="Headcount" value={`${guestCount} guests`} />
        ) : null}
        {delivery_address ? (
          <EmailRow label="Delivery To" value={delivery_address} last />
        ) : null}
      </EmailSection>

      {menuItems.length > 0 && (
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
      )}

      <EmailComponentBreakdown components={components} />

      <EmailSection label="Pricing">
        {subtotal != null ? (
          <EmailInvoiceRow label="Subtotal" amount={formatPrice(subtotal)} />
        ) : null}
        {discount != null && discount > 0 ? (
          <EmailInvoiceRow label="Discount" amount={`−${formatPrice(discount)}`} accent />
        ) : null}
        {tax != null ? (
          <EmailInvoiceRow label="Sales Tax" amount={formatPrice(tax)} />
        ) : null}
        {tip != null ? (
          <EmailInvoiceRow label="Tip" amount={formatPrice(tip)} />
        ) : null}
        {total != null ? (
          <EmailHighlightRow label="Total" value={formatPrice(total)} />
        ) : null}
      </EmailSection>

      <EmailCta label="Confirm This Order" href={confirmUrl} color={primaryColor} />
    </EmailLayout>
  )
}

export default function Preview() {
  return (
    <FranchiseCateringRequestEmail
      franchiseName="Zestia"
      primaryColor="#e85d26"
      confirmUrl="https://zorgotech.com/order/1001?token=preview"
      order={STUB_ORDER}
    />
  )
}
