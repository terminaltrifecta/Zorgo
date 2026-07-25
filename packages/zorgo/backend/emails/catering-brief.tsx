import * as React from "react"
import { Section, Text } from "@react-email/components"
import { formatInTimeZone } from "date-fns-tz"
import type { Order } from "../../universal"
import { LOCATION_ORDERING_TIMEZONE } from "../../universal/utils/locationOrderingAvailability"

const STUB_ORDERS: Order[] = [
  {
    order_id: 1001,
    customer: { first_name: "Jane", last_name: "Smith" },
    location_name: "Downtown",
    time_requested: new Date("2026-07-04T18:00:00").toISOString(),
    delivery_address: "123 Main St, Chicago IL 60601",
    total: 24000,
    subtotal: 21000,
    tax: 2100,
    tip: 900,
    type_id: 2,
    items: [
      {
        item_id: "1", name: "Taco Platter", quantity: 20, per_person: true, status: "active",
        components: [
          { id: 1, name: "Chicken", quantity_servings: 2, price_per_serving: 1000, measurement_type: "weight", serving_weight: 4 },
          { id: 2, name: "Rice", quantity_servings: 2, price_per_serving: 1000, measurement_type: "weight", serving_weight: 2 },
          { id: 3, name: "Chips", quantity_servings: 2, price_per_serving: 1000, measurement_type: "units", serving_weight: 2 },
          { id: 4, name: "Salsa", quantity_servings: 2, price_per_serving: 1000, measurement_type: "units", display_unit: "Cups", serving_weight: 2 },
        ],
      },
      { item_id: "2", name: "Chips & Salsa", quantity: 5, per_person: false, status: "active" },
    ],
  },
  {
    order_id: 1002,
    customer: { first_name: "Bob", last_name: "Jones" },
    location_name: "Wicker Park",
    time_requested: new Date("2026-07-06T12:00:00").toISOString(),
    delivery_address: null,
    total: 15000,
    subtotal: 13200,
    tax: 1320,
    tip: 480,
    type_id: 1,
    items: [
      {
        item_id: "3", name: "Burrito Box", quantity: 15, per_person: true, status: "active",
        components: [
          { id: 5, name: "Beef", quantity_servings: 1, price_per_serving: 1200, measurement_type: "weight", serving_weight: 6 },
          { id: 6, name: "Beans", quantity_servings: 1, price_per_serving: 600, measurement_type: "weight", serving_weight: 3 },
          { id: 7, name: "Cheese", quantity_servings: 1, price_per_serving: 400, measurement_type: "weight", serving_weight: 2 },
        ],
      },
    ],
  },
] as unknown as Order[]
import { ORDER_STORE_CONSTANTS, getOrderComponentBreakdown, getComponentDisplayQuantity } from "../../universal"
import { CateringEmailLayout, EmailProse, EmailRow, EmailSectionHeader } from "./components"

export interface CateringBriefEmailProps {
  franchiseName: string
  primaryColor: string
  windowStart: Date
  windowEnd: Date
  orders: Order[]
}

function OrderCard({ order, primaryColor }: { order: Order; primaryColor: string }) {
  const timeRequested = new Date(order.time_requested!)
  const dateLabel = formatInTimeZone(timeRequested, LOCATION_ORDERING_TIMEZONE, "EEEE, MMM d 'at' h:mm a")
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
  const dateRange = `${formatInTimeZone(windowStart, LOCATION_ORDERING_TIMEZONE, "MMM d")} – ${formatInTimeZone(windowEnd, LOCATION_ORDERING_TIMEZONE, "MMM d, yyyy")}`
  const count = orders.length
  const dayCount = Math.round((windowEnd.getTime() - windowStart.getTime()) / (1000 * 60 * 60 * 24))

  return (
    <CateringEmailLayout
      title={`Catering Brief — ${dateRange}`}
      preview={`${count} upcoming catering ${count === 1 ? "order" : "orders"} — ${dateRange}`}
      label={`Catering Brief · ${dateRange}`}
      franchiseName={franchiseName}
      primaryColor={primaryColor}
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

      {(() => {
        const groups: { locationName: string; orders: Order[] }[] = []
        for (const order of orders) {
          const locationName = order.location_name ?? `Location ${order.location_id}`
          const existing = groups.find((g) => g.locationName === locationName)
          if (existing) existing.orders.push(order)
          else groups.push({ locationName, orders: [order] })
        }
        return groups.map(({ locationName, orders: locationOrders }) => (
          <React.Fragment key={locationName}>
            <EmailSectionHeader label={locationName} />
            {locationOrders.map((order) => (
              <OrderCard key={order.order_id} order={order} primaryColor={primaryColor} />
            ))}
          </React.Fragment>
        ))
      })()}
    </CateringEmailLayout>
  )
}

export default function Preview() {
  return (
    <CateringBriefEmail
      franchiseName="Zestia"
      primaryColor="#e85d26"
      windowStart={new Date("2026-07-01")}
      windowEnd={new Date("2026-07-07")}
      orders={STUB_ORDERS}
    />
  )
}
