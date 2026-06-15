import * as React from "react"
import { Link, Section, Text } from "@react-email/components"
import type { Order } from "../../universal"
import { getOrderComponentBreakdown } from "../../universal"
import { fmtCents } from "./utils"
import {
  CateringEmailLayout,
  EmailAttachmentNotice,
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
  const { customer, order_id, time_requested, delivery_address, subtotal, service_fee, tax, total } = order
  const components = getOrderComponentBreakdown(order)

  const guestCount = order.items
    .filter((i) => i.per_person && i.status !== "removed")
    .reduce((sum, i) => sum + i.quantity, 0)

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
      title={`New Catering Request — #CAT-${order_id}`}
      preview={`New catering request from ${customer.first_name} ${customer.last_name ?? ""}`.trim()}
      subjectPrefix="New Catering Request"
      senderName={franchiseName}
      headerColor={primaryColor}
    >
      <Section className="h-2" />

      <EmailProse
        paragraphs={[
          "A new catering request has been submitted. Review the details below and confirm when you're ready to proceed. A detailed order brief is attached as a PDF.",
        ]}
      />

      <EmailAttachmentNotice filename={`catering-brief-${order_id}.pdf`} />

      <EmailSection label="Customer">
        <EmailRow
          label="Name"
          value={`${customer.first_name}${customer.last_name ? " " + customer.last_name : ""}`}
        />
        <EmailRow label="Email" value={emailLink || "—"} />
        <EmailRow label="Phone" value={phoneLink || "—"} last />
      </EmailSection>

      <EmailSection label="Order Details">
        <EmailRow label="Order #" value={`#CAT-${order_id}`} />
        {time_requested ? (
          <EmailRow label="Event Date" value={format(new Date(time_requested * 1000), "EEEE, MMMM d, yyyy")} />
        ) : null}
        {time_requested ? (
          <EmailRow label="Time" value={format(new Date(time_requested * 1000), "h:mm a")} />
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
          <EmailInvoiceRow label="Subtotal" detail="" amount={fmtCents(subtotal)} />
        ) : null}
        {service_fee != null ? (
          <EmailInvoiceRow label="Service Fee" detail="" amount={fmtCents(service_fee)} />
        ) : null}
        {tax != null ? (
          <EmailInvoiceRow label="Sales Tax" detail="" amount={fmtCents(tax)} />
        ) : null}
        {total != null ? <EmailHighlightRow label="Total" value={fmtCents(total)} /> : null}
      </EmailSection>

      <EmailCta label="Confirm This Order" href={confirmUrl} color={primaryColor} />

			<Text className="h-8" />
		</CateringEmailLayout>
	);
}
