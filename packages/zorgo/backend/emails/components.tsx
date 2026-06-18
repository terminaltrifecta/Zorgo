import * as React from "react"
import {
  Body,
  Container,
  Head,
  Html,
  Link,
  Preview,
  Section,
  Tailwind,
  Text,
} from "@react-email/components"
import type { Order, OrderComponent } from "../../universal"
import { getComponentDisplayQuantity } from "../../universal/utils/cateringUtils"

// ---------------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------------

interface CateringEmailLayoutProps {
  title: string
  preview: string
  label: string
  franchiseName: string
  primaryColor: string
  order?: Order
  children: React.ReactNode
}

export function CateringEmailLayout({
  title,
  preview,
  label,
  franchiseName,
  primaryColor,
  order,
  children,
}: CateringEmailLayoutProps) {
  const customerName = order
    ? [order.customer?.first_name, order.customer?.last_name].filter(Boolean).join(" ")
    : null
  const orderRef = order ? (order.order_code ?? order.order_id) : null

  return (
    <Html lang="en">
      <Head>
        <title>{title}</title>
      </Head>
      <Preview>{preview}</Preview>
      <Tailwind>
        <Body className="m-0 p-0 bg-stone-100 font-sans">
          <Container className="max-w-xl mx-auto my-10 bg-white rounded-xl overflow-hidden shadow-sm">
            {/* Header */}
            <Section style={{ backgroundColor: primaryColor }} className="px-10 py-8">
              <Text className="m-0 text-xs font-bold tracking-widest uppercase text-white">
                {label}
              </Text>
              <Text className="m-0 mt-2 text-2xl font-bold text-white">
                {franchiseName}
              </Text>
              {customerName && orderRef != null && (
                <table width="100%" cellPadding={0} cellSpacing={0} className="mt-2">
                  <tbody>
                    <tr>
                      <td>
                        <Text className="m-0 text-sm font-semibold capitalize text-white">
                          {customerName}
                        </Text>
                      </td>
                      <td align="right">
                        <span className="inline-block text-xs font-semibold tracking-wide text-white bg-white/20 px-3 py-1 rounded-full">
                          #{orderRef}
                        </span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              )}
            </Section>

            {/* Body sections rendered with consistent top padding */}
            <Section className="px-10 pt-8 flex flex-col gap-6">
              {children}
            </Section>

            <Section className="h-8" />

            {/* Footer */}
            <Section className="bg-stone-50 border-t border-stone-200 px-10 py-5 text-center">
              <Text className="m-0 text-xs text-stone-400">
                Powered by{" "}
                <Link href="https://zorgotech.com/" className="text-stone-400 font-bold underline">
                  Zorgo
                </Link>
              </Text>
            </Section>
          </Container>
        </Body>
      </Tailwind>
    </Html>
  )
}

// ---------------------------------------------------------------------------
// Prose block
// ---------------------------------------------------------------------------

export function EmailProse({ paragraphs }: { paragraphs: (string | React.ReactNode)[] }) {
  return (
    <div className="flex flex-col gap-2" style={{ marginBottom: 24 }}>
      {paragraphs.map((p, i) => (
        <Text key={i} className="m-0 text-base text-stone-600 leading-relaxed">
          {p}
        </Text>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Section with label + bordered table of rows
// ---------------------------------------------------------------------------

interface EmailSectionProps {
  label: string
  children: React.ReactNode
}

export function EmailSection({ label, children }: EmailSectionProps) {
  return (
    <div className="flex flex-col gap-2" style={{ marginBottom: 24 }}>
      <Text className="m-0 text-xs font-bold tracking-widest uppercase text-stone-400">
        {label}
      </Text>
      <table
        width="100%"
        cellPadding={0}
        cellSpacing={0}
        style={{ border: "1px solid #e7e5e4", borderRadius: 8, overflow: "hidden" }}
      >
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Row variants
// ---------------------------------------------------------------------------

interface EmailRowProps {
  label: string
  value: React.ReactNode
  note?: string
  last?: boolean
}

export function EmailRow({ label, value, note, last = false }: EmailRowProps) {
  const border = last ? undefined : { borderBottom: "1px solid #e7e5e4" }
  return (
    <tr>
      <td width="30%" className="px-4 py-3 bg-stone-50" style={border}>
        <Text className="m-0 text-xs font-bold tracking-wide uppercase text-stone-400">
          {label}
        </Text>
      </td>
      <td className="px-4 py-3" style={border}>
        <Text className="m-0 text-sm text-stone-900">{value || "—"}</Text>
        {note ? (
          <Text className="m-0 mt-1 text-xs text-stone-400 italic">{note}</Text>
        ) : null}
      </td>
    </tr>
  )
}

interface EmailHighlightRowProps {
  label: string
  value: string
  variant?: "success" | "neutral"
}

export function EmailHighlightRow({ label, value, variant = "success" }: EmailHighlightRowProps) {
  const muted = variant === "neutral"
  return (
    <tr style={{ borderTop: "2px solid #e7e5e4" }}>
      <td width="30%" className="px-4 py-4 bg-stone-50">
        <Text className="m-0 text-xs font-bold tracking-wide uppercase" style={{ color: muted ? "#a8a29e" : "#57534e" }}>
          {label}
        </Text>
      </td>
      <td align="right" className="px-4 py-4">
        <Text className="m-0 text-lg font-bold" style={{ color: muted ? "#78716c" : "#1c1917" }}>{value}</Text>
      </td>
    </tr>
  )
}

interface EmailInvoiceRowProps {
  label: string
  amount: string
  accent?: boolean
  last?: boolean
}

export function EmailInvoiceRow({ label, amount, accent = false, last = false }: EmailInvoiceRowProps) {
  const border = last ? undefined : { borderBottom: "1px solid #e7e5e4" }
  const labelColor = accent ? "#15803d" : undefined
  const amountColor = accent ? "#16a34a" : undefined

  return (
    <tr>
      <td width="30%" className="px-4 py-3 bg-stone-50" style={border}>
        <Text
          className="m-0 text-xs font-bold tracking-wide uppercase text-stone-400"
          style={labelColor ? { color: labelColor } : undefined}
        >
          {label}
        </Text>
      </td>
      <td align="right" className="px-4 py-3" style={border}>
        <Text
          className="m-0 text-sm font-bold text-stone-900"
          style={amountColor ? { color: amountColor } : undefined}
        >
          {amount || "—"}
        </Text>
      </td>
    </tr>
  )
}

// ---------------------------------------------------------------------------
// Component breakdown table
// ---------------------------------------------------------------------------

export function EmailComponentBreakdown({ components }: { components: OrderComponent[] }) {
  return (
    <div className="flex flex-col gap-2" style={{ marginBottom: 24 }}>
      <Text className="m-0 text-xs font-bold tracking-widest uppercase text-stone-400">
        Component Breakdown
      </Text>
      <table
        width="100%"
        cellPadding={0}
        cellSpacing={0}
        style={{ border: "1px solid #e7e5e4", borderRadius: 8, overflow: "hidden" }}
      >
        <thead>
          <tr style={{ borderBottom: "1px solid #e7e5e4" }}>
            <th align="left" className="px-4 py-3 bg-stone-50">
              <Text className="m-0 text-xs font-bold tracking-wide uppercase text-stone-400">
                Component
              </Text>
            </th>
            <th align="right" className="px-4 py-3 bg-stone-50">
              <Text className="m-0 text-xs font-bold tracking-wide uppercase text-stone-400">
                Servings
              </Text>
            </th>
            <th align="right" className="px-4 py-3 bg-stone-50">
              <Text className="m-0 text-xs font-bold tracking-wide uppercase text-stone-400">
                Total Qty
              </Text>
            </th>
          </tr>
        </thead>
        <tbody>
          {components.map((c, i) => {
            const border =
              i < components.length - 1 ? { borderBottom: "1px solid #e7e5e4" } : undefined
            return (
              <tr key={i}>
                <td className="px-4 py-3" style={border}>
                  <Text className="m-0 text-sm text-stone-900">{c.name}</Text>
                </td>
                <td align="right" className="px-4 py-3" style={border}>
                  <Text className="m-0 text-sm text-stone-500">{c.quantity_servings}</Text>
                </td>
                <td align="right" className="px-4 py-3" style={border}>
                  <Text className="m-0 text-sm font-bold text-stone-900">
                    {getComponentDisplayQuantity(c)}
                  </Text>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

// ---------------------------------------------------------------------------
// CTA button
// ---------------------------------------------------------------------------

interface EmailCtaProps {
  label: string
  href: string
  color: string
}

export function EmailCta({ label, href, color }: EmailCtaProps) {
  return (
    <Link
      href={href}
      style={{ backgroundColor: color }}
      className="block text-center px-8 py-4 rounded-lg text-base font-bold no-underline tracking-wide text-white"
    >
      {label} →
    </Link>
  )
}

// ---------------------------------------------------------------------------
// Badge
// ---------------------------------------------------------------------------

export function EmailBadge({ label }: { label: string }) {
  return (
    <span className="inline-block text-xs font-bold tracking-widest uppercase bg-green-50 text-green-600 px-4 py-2 rounded-full" style={{ marginBottom: 16 }}>
      {label}
    </span>
  )
}
