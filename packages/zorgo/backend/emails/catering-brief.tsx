import * as React from "react"
import { Section, Text } from "@react-email/components"
import { format } from "date-fns"
import type { Order } from "../../universal"
import { ORDER_STORE_CONSTANTS, getOrderComponentBreakdown, getComponentDisplayQuantity } from "../../universal"
import { CateringEmailLayout, EmailProse } from "./components"

export interface CateringBriefEmailProps {
  franchiseName: string
  primaryColor: string
  windowStart: Date
  windowEnd: Date
  orders: Order[]
}

function OrderCard({ order }: { order: Order }) {
  const timeRequested = new Date(order.time_requested! * 1000)
  const dateLabel = format(timeRequested, "EEEE, MMM d 'at' h:mm a")
  const customerName =
    [order.customer?.first_name, order.customer?.last_name].filter(Boolean).join(" ") || "Unknown"
  const isDelivery = order.type_id === ORDER_STORE_CONSTANTS.ORDER_TYPE.DELIVERY
  const menuItems = order.items.filter((i) => i.status !== "removed")
  const components = getOrderComponentBreakdown(order)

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
            <td style={{ backgroundColor: "#1c1917", padding: "14px 20px" }}>
              <Text className="m-0 text-[12px] font-bold text-white/50 tracking-[0.5px]">
                Order #{order.order_id}
              </Text>
              <Text className="m-0 mt-0.5 text-base font-bold text-white">{dateLabel}</Text>
            </td>
          </tr>

          <tr>
            <td style={{ padding: 0 }}>
              <table width="100%" cellPadding={0} cellSpacing={0}>
                <tbody>
                  <tr>
                    <td
                      width="35%"
                      style={{
                        padding: "11px 20px",
                        backgroundColor: "#fafaf9",
                        borderBottom: "1px solid #e7e5e4",
                      }}
                    >
                      <Text className="m-0 text-[11px] font-bold tracking-[1px] uppercase text-stone-400">
                        Customer
                      </Text>
                    </td>
                    <td style={{ padding: "11px 20px", borderBottom: "1px solid #e7e5e4" }}>
                      <Text className="m-0 text-sm text-stone-900">{customerName}</Text>
                    </td>
                  </tr>
                  <tr>
                    <td
                      width="35%"
                      style={{
                        padding: "11px 20px",
                        backgroundColor: "#fafaf9",
                        borderBottom: "1px solid #e7e5e4",
                      }}
                    >
                      <Text className="m-0 text-[11px] font-bold tracking-[1px] uppercase text-stone-400">
                        Type
                      </Text>
                    </td>
                    <td style={{ padding: "11px 20px", borderBottom: "1px solid #e7e5e4" }}>
                      <Text className="m-0 text-sm text-stone-900">
                        {isDelivery ? "Delivery" : "Pickup"}
                      </Text>
                    </td>
                  </tr>
                </tbody>
              </table>
            </td>
          </tr>

          <tr>
            <td style={{ padding: "14px 20px", borderBottom: "1px solid #e7e5e4" }}>
              <Text className="m-0 mb-2.5 text-[11px] font-bold tracking-[1.5px] uppercase text-stone-400">
                Selection
              </Text>
              <table cellPadding={0} cellSpacing={0}>
                <tbody>
                  {menuItems.map((item, i) => (
                    <tr key={i}>
                      <td style={{ paddingTop: 3, paddingBottom: 3 }}>
                        <Text className="m-0 text-sm text-stone-900">
                          <strong>{item.name}</strong>{" "}
                          <span className="text-stone-500">×{item.quantity}</span>
                        </Text>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </td>
          </tr>

          <tr>
            <td style={{ padding: "14px 20px" }}>
              <Text className="m-0 mb-2.5 text-[11px] font-bold tracking-[1.5px] uppercase text-stone-400">
                Components
              </Text>
              <table cellPadding={0} cellSpacing={0}>
                <tbody>
                  {components.map((c, i) => (
                    <tr key={i}>
                      <td style={{ paddingTop: 3, paddingBottom: 3 }}>
                        <Text className="m-0 text-sm text-stone-900">
                          <strong>{c.name}</strong>{" "}
                          <span className="text-stone-500">{getComponentDisplayQuantity(c)}</span>
                        </Text>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </td>
          </tr>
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
      subjectPrefix={`Catering Brief · ${dateRange}`}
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
        <OrderCard key={order.order_id} order={order} />
      ))}

      <Text className="h-8" />
    </CateringEmailLayout>
  )
}
