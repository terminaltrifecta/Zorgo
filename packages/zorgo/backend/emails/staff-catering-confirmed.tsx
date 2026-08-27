import * as React from "react"
import type { Order } from "../../universal"
import { EmailCta, EmailLayout, EmailProse } from "./components"

const STUB_ORDER: Order = {
  order_id: 1001,
  customer: { first_name: "Jane", last_name: "Smith", email: "jane@example.com", phone: "555-867-5309" },
  location_name: "Downtown",
  items: [],
} as unknown as Order

export const EMAIL_NAME = "Catering Order Confirmed"

export interface StaffCateringConfirmedProps {
  franchiseName: string
  primaryColor: string
  orderUrl: string
  order: Order
}

export function StaffCateringConfirmedEmail({
  franchiseName,
  primaryColor,
  orderUrl,
  order,
}: StaffCateringConfirmedProps) {
  const where = order.location_name ?? `location ${order.location_id}`

  return (
    <EmailLayout
      title={`Catering Order Confirmed — #${order.order_id}`}
      preview={`Catering order #${order.order_id} at ${where} is confirmed`}
      label={EMAIL_NAME}
      franchiseName={franchiseName}
      primaryColor={primaryColor}
      order={order}
    >
      <EmailProse
        paragraphs={[
          <>
            Catering order <strong>#{order.order_id}</strong> at {where} is confirmed and the
            card on file has been charged.
          </>,
        ]}
      />

      <EmailCta label="View Order" href={orderUrl} color={primaryColor} />
    </EmailLayout>
  )
}

export default function Preview() {
  return (
    <StaffCateringConfirmedEmail
      franchiseName="Zestia"
      primaryColor="#e85d26"
      orderUrl="https://gozestia.com/order/1001?token=preview"
      order={STUB_ORDER}
    />
  )
}
