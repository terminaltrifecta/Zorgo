import * as React from "react"
import type { Order } from "../../universal"
import { formatPrice } from "../../universal"
import {
  CateringEmailLayout,
  EmailBadge,
  EmailHighlightRow,
  EmailInvoiceRow,
  EmailProse,
  EmailRow,
  EmailSection,
} from "./components"
import { format } from "date-fns"

export interface CustomerCateringConfirmedProps {
  franchiseName: string
  primaryColor: string
  order: Order
}

export function CustomerCateringConfirmedEmail({
  franchiseName,
  primaryColor,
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
    <CateringEmailLayout
      title={`Your Catering Order is Confirmed — #${order_id}`}
      preview={`Your catering order #${order_id} has been confirmed!`}
      eyebrow="Catering Order Confirmed"
      senderName={franchiseName}
      headerColor={primaryColor}
    >
      <EmailBadge label="Confirmed" />

      <EmailProse
        paragraphs={[
          `Hi ${customer.first_name},`,
          "Your catering order has been confirmed! We're excited to be part of your event. Your card on file has been charged for the amount below.",
        ]}
      />

      <EmailSection label="Order Details">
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
          <EmailRow label="Delivery To" value={delivery_address} last />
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
    </CateringEmailLayout>
  )
}
