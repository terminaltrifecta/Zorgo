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
import type { OrderComponent } from "../../universal"
import { getComponentDisplayQuantity } from "../../universal/utils/cateringUtils"

// ---------------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------------

interface CateringEmailLayoutProps {
  title: string
  preview: string
  eyebrow: string
  senderName: string
  headerColor: string
  headerMeta?: { customerName: string; orderId: string | number }
  children: React.ReactNode
}

export function CateringEmailLayout({
  title,
  preview,
  eyebrow,
  senderName,
  headerColor,
  headerMeta,
  children,
}: CateringEmailLayoutProps) {
  return (
    <Html lang="en">
      <Head>
        <title>{title}</title>
      </Head>
      <Preview>{preview}</Preview>
      <Tailwind>
        <Body className="m-0 p-0 bg-stone-100 font-sans">
          <Container className="max-w-[600px] mx-auto my-10 bg-white rounded-xl overflow-hidden shadow-sm">
            {/* Header */}
            <Section style={{ backgroundColor: headerColor }} className="px-10 py-7">
              <Text className="m-0 text-[11px] font-bold tracking-[2px] uppercase text-white/70">
                {eyebrow}
              </Text>
              <Text className="m-0 mt-1.5 text-[22px] font-bold text-white">
                {senderName}
              </Text>
              {headerMeta && (
                <Text className="m-0 mt-2 text-[13px] font-semibold text-white/70">
                  {headerMeta.customerName}{" "}
                  <span
                    style={{
                      display: "inline-block",
                      fontSize: 11,
                      fontWeight: 600,
                      letterSpacing: 0.5,
                      color: "rgba(255,255,255,0.55)",
                      background: "rgba(0,0,0,0.18)",
                      padding: "3px 9px",
                      borderRadius: 100,
                    }}
                  >
                    #{headerMeta.orderId}
                  </span>
                </Text>
              )}
            </Section>

            {children}

            {/* Consistent bottom padding before footer — individual emails don't need a trailing spacer */}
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
    <Section className="px-10 pt-6">
      {paragraphs.map((p, i) => (
        <Text key={i} className="m-0 mb-3 text-[15px] text-stone-600 leading-relaxed">
          {p}
        </Text>
      ))}
    </Section>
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
    <Section className="px-10 pt-6">
      <Text className="m-0 mb-3 text-[11px] font-bold tracking-[1.5px] uppercase text-stone-400">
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
    </Section>
  )
}

// ---------------------------------------------------------------------------
// Row variants
// ---------------------------------------------------------------------------

interface EmailRowProps {
  label: string
  value: React.ReactNode
  last?: boolean
}

export function EmailRow({ label, value, last = false }: EmailRowProps) {
  const borderStyle = last ? undefined : { borderBottom: "1px solid #e7e5e4" }
  return (
    <tr>
      <td width="35%" style={{ padding: "12px 16px", backgroundColor: "#fafaf9", ...borderStyle }}>
        <Text className="m-0 text-[11px] font-bold tracking-[1px] uppercase text-stone-400">
          {label}
        </Text>
      </td>
      <td style={{ padding: "12px 16px", ...borderStyle }}>
        <Text className="m-0 text-sm text-stone-900">{value || "—"}</Text>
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
  const isSuccess = variant === "success"
  const bg = isSuccess ? "#f0fdf4" : "#fafaf9"
  const labelColor = isSuccess ? "#15803d" : "#78716c"
  const valueColor = isSuccess ? "#16a34a" : "#1c1917"

  return (
    <tr>
      <td width="35%" style={{ padding: "14px 16px", backgroundColor: bg }}>
        <Text className="m-0 text-[11px] font-bold tracking-[1px] uppercase" style={{ color: labelColor }}>
          {label}
        </Text>
      </td>
      <td style={{ padding: "14px 16px", backgroundColor: bg }}>
        <Text className="m-0 text-lg font-bold" style={{ color: valueColor }}>{value}</Text>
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
  const borderStyle = last ? undefined : { borderBottom: "1px solid #e7e5e4" }
  const labelColor = accent ? "#15803d" : undefined
  const amountColor = accent ? "#16a34a" : undefined

  return (
    <tr>
      <td width="35%" style={{ padding: "12px 16px", backgroundColor: "#fafaf9", ...borderStyle }}>
        <Text
          className="m-0 text-[11px] font-bold tracking-[1px] uppercase text-stone-400"
          style={labelColor ? { color: labelColor } : undefined}
        >
          {label}
        </Text>
      </td>
      <td align="right" style={{ padding: "12px 16px", ...borderStyle }}>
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
    <Section className="px-10 pt-6">
      <Text className="m-0 mb-3 text-[11px] font-bold tracking-[1.5px] uppercase text-stone-400">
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
            {(["Component", "Servings", "Total Qty"] as const).map((col, i) => (
              <th
                key={col}
                align={i === 0 ? "left" : "right"}
                style={{ padding: "10px 16px", backgroundColor: "#fafaf9" }}
              >
                <Text className="m-0 text-[10px] font-bold tracking-[1px] uppercase text-stone-400">
                  {col}
                </Text>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {components.map((c, i) => {
            const borderStyle =
              i < components.length - 1 ? { borderBottom: "1px solid #e7e5e4" } : undefined
            return (
              <tr key={i}>
                <td style={{ padding: "12px 16px", ...borderStyle }}>
                  <Text className="m-0 text-sm text-stone-900">{c.name}</Text>
                </td>
                <td align="right" style={{ padding: "12px 16px", ...borderStyle }}>
                  <Text className="m-0 text-sm text-stone-500">{c.quantity_servings}</Text>
                </td>
                <td align="right" style={{ padding: "12px 16px", ...borderStyle }}>
                  <Text className="m-0 text-sm font-bold text-stone-900">
                    {getComponentDisplayQuantity(c)}
                  </Text>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </Section>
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
    <Section className="px-10 pt-7">
      <Link
        href={href}
        style={{ backgroundColor: color }}
        className="block text-center px-8 py-4 rounded-lg text-base font-bold no-underline tracking-[0.3px] text-white"
      >
        {label} →
      </Link>
    </Section>
  )
}

// ---------------------------------------------------------------------------
// Badge
// ---------------------------------------------------------------------------

export function EmailBadge({ label }: { label: string }) {
  return (
    <Section className="px-10 pt-6">
      <span
        style={{
          display: "inline-block",
          padding: "8px 18px",
          borderRadius: 100,
          fontSize: 12,
          fontWeight: 700,
          letterSpacing: 1,
          textTransform: "uppercase",
          backgroundColor: "#f0fdf4",
          color: "#16a34a",
        }}
      >
        {label}
      </span>
    </Section>
  )
}
