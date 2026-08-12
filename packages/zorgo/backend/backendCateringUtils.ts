import type { SupabaseClient } from "@supabase/supabase-js"
import type { Resend } from "resend"
import type { Redis } from "@upstash/redis"
import { render } from "@react-email/render"
import type { Franchise, Order } from "../universal"
import { getFranchiseFeatureConfig } from "../universal"
import { buildCateringConfirmUrl, getOrderComponentBreakdown } from "../universal/utils/cateringUtils"
import { generateToken } from "./tokenUtils"
import { generateCateringOrderPdf } from "./cateringPdf"
import { FranchiseCateringRequestEmail } from "./emails/franchise-catering-request"
import { CustomerCateringRequestEmail } from "./emails/customer-catering-request"
import { CustomerCateringConfirmedEmail } from "./emails/customer-catering-confirmed"

const THIRTY_DAYS_SECONDS = 30 * 24 * 60 * 60

export async function sendCateringOrderEmails(
  order: Order,
  franchise: Franchise,
  deps: { redis: Redis; supabase: SupabaseClient; resend: Resend; siteUrl: string },
): Promise<void> {
  const { redis, supabase, resend, siteUrl } = deps

  const { data: branding } = await supabase
    .from("franchise_branding")
    .select("primary")
    .eq("franchise_id", franchise.franchise_id)
    .single();

  const cateringConfig = await getFranchiseFeatureConfig(franchise.franchise_id, "catering")
  const recipients = (cateringConfig?.notification_emails ?? [])
    .filter((r) => r.location_id == null || r.location_id === order.location_id)
    .map((r) => r.email)
  const franchiseName = franchise?.name ?? "Restaurant"
  const primaryColor = branding?.primary ?? "#1c1917"

  const token = await generateToken(redis, "catering_confirm", { orderId: order.order_id }, THIRTY_DAYS_SECONDS)
  const confirmUrl = buildCateringConfirmUrl(siteUrl, token)

  const sends: Promise<unknown>[] = []

  if (recipients.length && franchise) {
    console.log("[sendCateringOrderEmails] order.location_name:", order.location_name)
    console.log("[sendCateringOrderEmails] order items components/selections:", JSON.stringify(
      order.items.map(i => ({
        name: i.name,
        components: i.components?.map(c => ({ name: c.name, measurement_type: c.measurement_type, display_unit: c.display_unit, serving_weight: c.serving_weight, quantity_servings: c.quantity_servings })),
        selections: i.selections?.flatMap(s => s.selections.filter(sel => sel.type === "component").map(sel => ({ name: sel.name, measurement_type: (sel as any).measurement_type, display_unit: (sel as any).display_unit, serving_weight: (sel as any).serving_weight, quantity: sel.quantity }))),
      })),
      null, 2
    ))
    const components = getOrderComponentBreakdown(order)
    console.log("[sendCateringOrderEmails] component breakdown:", JSON.stringify(
      components.map(c => ({ name: c.name, measurement_type: c.measurement_type, display_unit: c.display_unit, serving_weight: c.serving_weight, quantity_servings: c.quantity_servings })),
      null, 2
    ))
    sends.push(
      Promise.all([
        render(FranchiseCateringRequestEmail({ franchiseName, primaryColor, confirmUrl, order })),
        generateCateringOrderPdf(order, franchise, components),
      ]).then(([html, pdfBuffer]) =>
        resend.emails.send({
          from: "confirmation@zorgotech.com",
          to: recipients,
          subject: ` [${order.location_name}] — New ${franchiseName} Catering Request — #${order.order_code ?? order.order_id.toString()}`,
          html,
          attachments: [{ filename: `catering-brief-${order.order_id}.pdf`, content: pdfBuffer }],
        })
      )
    )
  } else {
    console.warn(`[sendCateringOrderEmails] No notification recipients for franchise ${franchise.franchise_id} (location ${order.location_id}) — skipping franchise email`)
  }

  if (order.customer.email) {
    sends.push(
      render(CustomerCateringRequestEmail({ franchiseName, primaryColor, order })).then(html =>
        resend.emails.send({
          from: "confirmation@zorgotech.com",
          to: order.customer.email!,
          subject: `Your ${franchiseName} Catering Request — #${order.order_code ?? order.order_id.toString()}`,
          html,
        })
      )
    )
  }

  await Promise.all(sends)
}

/** Returns the recipient email on send, null when the order has no customer email. */
export async function sendCateringConfirmedEmail(
  order: Order,
  franchiseId: number,
  deps: { supabase: SupabaseClient; resend: Resend },
): Promise<string | null> {
  const { supabase, resend } = deps

  const [{ data: franchise }, { data: branding }] = await Promise.all([
    supabase.from("franchises").select("name").eq("franchise_id", franchiseId).single(),
    supabase.from("franchise_branding").select("primary").eq("franchise_id", franchiseId).single(),
  ])

  const franchiseName = franchise?.name ?? "Restaurant"
  const primaryColor = branding?.primary ?? "#1c1917"

  if (!order.customer.email) return null

  const html = await render(CustomerCateringConfirmedEmail({ franchiseName, primaryColor, order }))
  await resend.emails.send({
    from: "confirmation@zorgotech.com",
    to: order.customer.email,
    subject: `Your ${franchiseName} Catering Order is Confirmed — #${order.order_code ?? order.order_id}`,
    html,
  })
  return order.customer.email
}
