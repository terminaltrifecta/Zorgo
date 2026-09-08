import * as React from "react"
import type { Order } from "../../universal"
import { EmailCta, EmailLayout, EmailProse, EmailRow, EmailSection } from "./components"
import { formatInTimeZone } from "date-fns-tz"
import { LOCATION_ORDERING_TIMEZONE } from "../../universal/utils/locationOrderingAvailability"

export const EMAIL_NAME = "Order Time Updated"

export interface OrderRescheduledProps {
  franchiseName: string
  primaryColor: string
  /** Absent for a franchise with no zorgo/next site yet — the email still sends, just
   *  without a "View Your Order" link to click. */
  orderUrl?: string
  order: Order
  oldTime: string
  newTime: string
}

function formatTime(iso: string): string {
  const date = new Date(iso)
  return `${formatInTimeZone(date, LOCATION_ORDERING_TIMEZONE, "EEEE, MMMM d, yyyy")} at ${formatInTimeZone(date, LOCATION_ORDERING_TIMEZONE, "h:mm a")}`
}

export function OrderRescheduledEmail({
  franchiseName,
  primaryColor,
  orderUrl,
  order,
  oldTime,
  newTime,
}: OrderRescheduledProps) {
  const { customer, order_id, location_name } = order

  return (
    <EmailLayout
      title={`Your Order Time Has Changed — #${order_id}`}
      preview={`Your order #${order_id} was rescheduled to ${formatTime(newTime)}.`}
      label={EMAIL_NAME}
      franchiseName={franchiseName}
      primaryColor={primaryColor}
      subheader="Your order time has changed"
    >
      <EmailProse
        paragraphs={[
          `Hi ${customer.first_name},`,
          `${franchiseName} has updated the requested time for your order.`,
        ]}
      />

      <EmailSection label="Order Details">
        <EmailRow label="Order #" value={`#${order_id}`} />
        {location_name ? <EmailRow label="Location" value={location_name} /> : null}
        <EmailRow label="Previous Time" value={formatTime(oldTime)} />
        <EmailRow label="New Time" value={formatTime(newTime)} last />
      </EmailSection>

      {orderUrl && <EmailCta label="View Your Order" href={orderUrl} color={primaryColor} />}
    </EmailLayout>
  )
}

export default function Preview() {
  return (
    <OrderRescheduledEmail
      franchiseName="Zestia"
      primaryColor="#e85d26"
      orderUrl="https://gozestia.com/order/1001?token=preview"
      order={
        {
          order_id: 1001,
          customer: { first_name: "Jane", last_name: "Smith", email: "jane@example.com", phone: "555-867-5309" },
          location_name: "Downtown",
        } as unknown as Order
      }
      oldTime={new Date("2026-07-04T18:00:00").toISOString()}
      newTime={new Date("2026-07-04T18:15:00").toISOString()}
    />
  )
}
