import * as React from "react"
import { Link } from "@react-email/components"
import type { Order } from "../../universal"
import { getOrderComponentBreakdown, formatPrice } from "../../universal"
import {
  CateringEmailLayout,
  EmailComponentBreakdown,
  EmailCta,
  EmailHighlightRow,
  EmailInvoiceRow,
  EmailProse,
  EmailRow,
  EmailSection,
} from "./components"
import { format } from "date-fns"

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
  const { customer, order_id, time_requested, delivery_address, subtotal, tax, total, tip, discount } = order
  const components = getOrderComponentBreakdown(order)

  const guestCount = order.items
    .filter((i) => i.per_person && i.status !== "removed")
    .reduce((sum, i) => sum + i.quantity, 0)

  const customerName = `${customer.first_name}${customer.last_name ? ` ${customer.last_name}` : ""}`

  const emailLink = customer.email ? (
    <Link href={`mailto:${customer.email}`} style={{ color: primaryColor, textDecoration: "none" }}>
      {customer.email}
    </Link>
  ) : null

  const phoneLink = customer.phone ? (
    <Link href={`tel:${customer.phone}`} style={{ color: primaryColor, textDecoration: "none" }}>
      {customer.phone}
    </Link>
  ) : null

  return (
    <CateringEmailLayout
      title={`New Catering Request — #${order_id}`}
      preview={`New catering request from ${customerName}`}
      eyebrow="New Catering Request"
      senderName={franchiseName}
      headerColor={primaryColor}
      headerMeta={{ customerName, orderId: order_id }}
    >
      <EmailProse
        paragraphs={[
          "A new catering request has been submitted. Review the details below and confirm when you're ready to proceed — the customer's card will be charged upon confirmation.",
          "A catering preparation breakdown has been attached to this email.",
        ]}
      />

      <EmailSection label="Customer">
        <EmailRow label="Name" value={customerName} />
        <EmailRow label="Email" value={emailLink} />
        <EmailRow label="Phone" value={phoneLink} last />
      </EmailSection>

      <EmailSection label="Order Details">
        <EmailRow label="Order #" value={`#${order_id}`} />
        {time_requested ? (
          <EmailRow
            label="Event Date"
            value={`${format(new Date(time_requested), "EEEE, MMMM d, yyyy")} at ${format(new Date(time_requested), "h:mm a")}`}
          />
        ) : null}
        {guestCount > 0 ? (
          <EmailRow label="Headcount" value={`${guestCount} guests`} />
        ) : null}
        {delivery_address ? (
          <EmailRow label="Delivery To" value={delivery_address} last />
        ) : null}
      </EmailSection>

      <EmailComponentBreakdown components={components} />

      <EmailSection label="Pricing">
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
          <EmailHighlightRow label="Total" value={formatPrice(total)} />
        ) : null}
      </EmailSection>

      <EmailCta label="Confirm This Order" href={confirmUrl} color={primaryColor} />
    </CateringEmailLayout>
  )
}
