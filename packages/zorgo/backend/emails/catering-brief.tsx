import * as React from "react"
import { Section, Text } from "@react-email/components"
import { format } from "date-fns"
import type { Order } from "../../universal"
import { ORDER_STORE_CONSTANTS, getOrderComponentBreakdown, getComponentDisplayQuantity } from "../../universal"
import { CateringEmailLayout, EmailProse, EmailRow } from "./components"

export interface CateringBriefEmailProps {
  franchiseName: string
  primaryColor: string
  windowStart: Date
  windowEnd: Date
  orders: Order[]
}

function OrderCard({ order, primaryColor }: { order: Order; primaryColor: string }) {
  const timeRequested = new Date(order.time_requested!)
  const dateLabel = format(timeRequested, "EEEE, MMM d 'at' h:mm a")
  const customerName =
    [order.customer?.first_name, order.customer?.last_name].filter(Boolean).join(" ") || "Unknown"
  const isDelivery = order.type_id === ORDER_STORE_CONSTANTS.ORDER_TYPE.DELIVERY
  const menuItems = order.items.filter((i) => i.status !== "removed")
  const components = getOrderComponentBreakdown(order)

  const selectionSummary = menuItems
    .map((item) => `${item.name} ×${item.quantity}`)
    .join(",  ")

  const componentSummary = components
    .map((c) => `${c.name}: ${getComponentDisplayQuantity(c)}`)
    .join(",  ")

  const hasComponents = components.length > 0

  return (
    <Section className="px-10 pt-4">
      <table
        width="100%"
        cellPadding={0}
        cellSpacing={0}
        style={{ border: "1px solid #e7e5e4", borderRadius: 10, overflow: "hidden" }}
      >
        <tbody>
          <tr>
            <td colSpan={2} style={{ backgroundColor: primaryColor, padding: "14px 20px" }}>
              <Text className="m-0 text-[12px] font-bold text-white/50 tracking-[0.5px]">
                Order #{order.order_id}
              </Text>
              <Text className="m-0 mt-0.5 text-base font-bold text-white">{dateLabel}</Text>
            </td>
          </tr>
          <EmailRow label="Customer" value={customerName} />
          <EmailRow label="Type" value={isDelivery ? "Delivery" : "Pickup"} />
          {menuItems.length > 0 && (
            <EmailRow label="Selection" value={selectionSummary} last={!hasComponents} />
          )}
          {hasComponents && (
            <EmailRow label="Components" value={componentSummary} last />
          )}
        </tbody>
      </table>
    </Section>
  )
}

export function CateringBriefEmail({
  franchiseName,
  primaryColor,
  windowStart,
  windowEnd,
  orders,
}: CateringBriefEmailProps) {
  const dateRange = `${format(windowStart, "MMM d")} – ${format(windowEnd, "MMM d, yyyy")}`
  const count = orders.length
  const dayCount = Math.round((windowEnd.getTime() - windowStart.getTime()) / (1000 * 60 * 60 * 24))

  return (
    <CateringEmailLayout
      title={`Catering Brief — ${dateRange}`}
      preview={`${count} upcoming catering ${count === 1 ? "order" : "orders"} — ${dateRange}`}
      eyebrow={`Catering Brief · ${dateRange}`}
      senderName={franchiseName}
      headerColor={primaryColor}
    >
      <EmailProse
        paragraphs={[
          <>
            You have{" "}
            <strong style={{ color: "#1c1917" }}>
              {count} upcoming catering {count === 1 ? "order" : "orders"}
            </strong>{" "}
            in the next {dayCount} days.
          </>,
        ]}
      />

      {orders.map((order) => (
        <OrderCard key={order.order_id} order={order} primaryColor={primaryColor} />
      ))}
    </CateringEmailLayout>
  )
}
