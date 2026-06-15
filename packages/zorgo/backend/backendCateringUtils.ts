import type { SupabaseClient } from "@supabase/supabase-js"
import type { Resend } from "resend"
import type { Redis } from "@upstash/redis"
import { render } from "@react-email/render"
import type { Order } from "../universal"
import { buildCateringConfirmUrl, getOrderComponentBreakdown } from "../universal/utils/cateringUtils"
import { generateToken } from "./tokenUtils"
import { generateCateringOrderPdf } from "./cateringPdf"
import { FranchiseCateringRequestEmail } from "./emails/franchise-catering-request"
import { CustomerCateringRequestEmail } from "./emails/customer-catering-request"
import { CustomerCateringConfirmedEmail } from "./emails/customer-catering-confirmed"

const THIRTY_DAYS_SECONDS = 30 * 24 * 60 * 60

export async function sendCateringOrderEmails(
  order: Order,
  franchiseId: number,
  deps: { redis: Redis; supabase: SupabaseClient; resend: Resend; siteUrl: string; fromAddress: string },
): Promise<void> {
  const { redis, supabase, resend, siteUrl, fromAddress } = deps

  const [{ data: cateringConfig }, { data: franchise }, { data: branding }] = await Promise.all([
    supabase.from("franchise_catering_config").select("notification_email").eq("franchise_id", franchiseId).single(),
    supabase.from("franchises").select("*").eq("franchise_id", franchiseId).single(),
    supabase.from("franchise_branding").select("primary_color").eq("franchise_id", franchiseId).single(),
  ])

  const notificationEmail = cateringConfig?.notification_email
  const franchiseName = franchise?.name ?? "Restaurant"
  const primaryColor = branding?.primary_color ?? "#1c1917"

  const token = await generateToken(redis, "catering_confirm", { orderId: order.order_id }, THIRTY_DAYS_SECONDS)
  const confirmUrl = buildCateringConfirmUrl(siteUrl, token)

  const sends: Promise<unknown>[] = []

  if (notificationEmail && franchise) {
    const components = getOrderComponentBreakdown(order)
    sends.push(
      Promise.all([
        render(FranchiseCateringRequestEmail({ franchiseName, primaryColor, confirmUrl, order })),
        generateCateringOrderPdf(order, franchise, components),
      ]).then(([html, pdfBuffer]) =>
        resend.emails.send({
          from: fromAddress,
          to: notificationEmail,
          subject: `New Catering Request — #CAT-${order.order_id}`,
          html,
          attachments: [{ filename: `catering-brief-${order.order_id}.pdf`, content: pdfBuffer }],
        })
      )
    )
  } else {
    console.warn(`[sendCateringOrderEmails] No notification_email for franchise ${franchiseId} — skipping franchise email`)
  }

  if (order.customer.email) {
    sends.push(
      render(CustomerCateringRequestEmail({ franchiseName, primaryColor, order })).then(html =>
        resend.emails.send({
          from: fromAddress,
          to: order.customer.email!,
          subject: `Your Catering Request — #${order.order_code ?? order.order_id.toString()}`,
          html,
        })
      )
    )
  }

  await Promise.all(sends)
}

export async function sendCateringConfirmedEmail(
  order: Order,
  franchiseId: number,
  deps: { supabase: SupabaseClient; resend: Resend; fromAddress: string },
): Promise<void> {
  const { supabase, resend, fromAddress } = deps

  const [{ data: franchise }, { data: branding }] = await Promise.all([
    supabase.from("franchises").select("name").eq("franchise_id", franchiseId).single(),
    supabase.from("franchise_branding").select("primary_color").eq("franchise_id", franchiseId).single(),
  ])

  const franchiseName = franchise?.name ?? "Restaurant"
  const primaryColor = branding?.primary_color ?? "#1c1917"

  if (!order.customer.email) return

  const html = await render(CustomerCateringConfirmedEmail({ franchiseName, primaryColor, order }))
  await resend.emails.send({
    from: fromAddress,
    to: order.customer.email,
    subject: `Your Catering Order is Confirmed — #CAT-${order.order_id}`,
    html,
  })
}
