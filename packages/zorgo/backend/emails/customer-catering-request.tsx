import * as React from "react"
import type { Order } from "../../universal"
import { formatPrice } from "../../universal"
import {
  CateringEmailLayout,
  EmailHighlightRow,
  EmailProse,
  EmailRow,
  EmailSection,
} from "./components"
import { format } from "date-fns"

export interface CustomerCateringRequestProps {
  franchiseName: string
  primaryColor: string
  order: Order
}

export function CustomerCateringRequestEmail({
  franchiseName,
  primaryColor,
  order,
}: CustomerCateringRequestProps) {
  const { customer, order_id, time_requested, delivery_address, total, items } = order

  const guestCount = items
    .filter((i) => i.per_person && i.status !== "removed")
    .reduce((sum, i) => sum + i.quantity, 0)

  const menuItems = items.filter((i) => i.status !== "removed")

  return (
    <CateringEmailLayout
      title={`Catering Request Received — #${order_id}`}
      preview={`We've received your catering request — #${order_id}`}
      eyebrow="Catering Request Received"
      senderName={franchiseName}
      headerColor={primaryColor}
    >
      <EmailProse
        paragraphs={[
          `Hi ${customer.first_name},`,
          "We've received your catering request and we're reviewing it now. You'll receive an update from us once your order is confirmed.",
          "No payment has been collected yet — your card will only be charged upon confirmation.",
        ]}
      />

      <EmailSection label="Your Request">
        <EmailRow label="Order #" value={`#${order_id}`} />
        {time_requested ? (
          <EmailRow
            label="Event Date"
            value={`${format(new Date(time_requested), "EEEE, MMMM d, yyyy")} at ${format(new Date(time_requested), "h:mm a")}`}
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
            last={i === menuItems.length - 1}
          />
        ))}
      </EmailSection>
    </CateringEmailLayout>
  )
}
