import { Resend } from "resend"
import express from "express"
import multer from "multer"

const router = express.Router()
const resend = new Resend(process.env.CLAWSORGO_RESEND_API_KEY)
// everybody thank gio for making our main resend on his personal account

// ─── Constants ────────────────────────────────────────────────────────────────

const CONTACT_EMAIL = "info@gozestia.com"
const FOOD_TRUCK_EMAIL = "foodtruck@gozestia.com"

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
}

// ─── Shared utilities ─────────────────────────────────────────────────────────

function normalizeFormField(value: unknown): string {
  if (Array.isArray(value)) return normalizeFormField(value[0])
  if (value == null) return ""
  return String(value).trim()
}

function recipientForCategory(category: unknown): string {
  const c = normalizeFormField(category).toLowerCase()
  if (c === "food truck" || c.startsWith("food truck")) return FOOD_TRUCK_EMAIL
  return CONTACT_EMAIL
}

function setCors(res: any) {
  Object.entries(CORS_HEADERS).forEach(([k, v]) => res.setHeader(k, v))
}

function fmtDate(raw: string): string {
  if (!raw) return raw
  const [y, mo, d] = raw.split("-")
  return `${mo}/${d}/${y}`
}

function fmtTime(raw: string): string {
  if (!raw) return raw
  const [hStr, mStr] = raw.split(":")
  const h = parseInt(hStr)
  const period = h >= 12 ? "PM" : "AM"
  const hour = h % 12 || 12
  return `${hour}:${mStr} ${period}`
}

function fmtCents(cents: number): string {
  return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" })
}

function fmtDollars(dollars: number): string {
  return dollars.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  })
}

// ─── Shared HTML email primitives ─────────────────────────────────────────────

function emailShell(title: string, subjectPrefix: string, senderName: string, body: string): string {
  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
      <title>${title}</title>
    </head>
    <body style="margin:0;padding:0;background:#f5f5f4;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;">
      <table width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f4;padding:40px 0;">
        <tr>
          <td align="center">
            <table width="600" cellpadding="0" cellspacing="0"
              style="background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.06);max-width:600px;width:100%;">

              <!-- Header -->
              <tr>
                <td style="background:#c0392b;padding:28px 40px;">
                  <p style="margin:0;font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:rgba(255,255,255,0.7);">
                    ${subjectPrefix}
                  </p>
                  <h1 style="margin:6px 0 0;font-size:22px;font-weight:700;color:#ffffff;">
                    ${senderName}
                  </h1>
                </td>
              </tr>

              <!-- Body -->
              ${body}

              <!-- Footer -->
              <tr>
                <td style="background:#fafaf9;border-top:1px solid #e7e5e4;padding:20px 40px;text-align:center;">
                  <p style="margin:0;font-size:12px;color:#a8a29e;">
                    Powered by <a href="https://zorgotech.com/" style="color:#a8a29e;font-weight:700;text-decoration:underline;">Zorgo</a>
                  </p>
                </td>
              </tr>

            </table>
          </td>
        </tr>
      </table>
    </body>
    </html>
  `
}

function emailSection(label: string, rows: string): string {
  return `
    <tr>
      <td style="padding:24px 40px 0;">
        <p style="margin:0 0 12px;font-size:11px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:#a8a29e;">
          ${label}
        </p>
        <table width="100%" cellpadding="0" cellspacing="0"
          style="border:1px solid #e7e5e4;border-radius:8px;overflow:hidden;">
          ${rows}
        </table>
      </td>
    </tr>
  `
}

function emailRow(label: string, value: string, last = false): string {
  const border = last ? "" : "border-bottom:1px solid #e7e5e4;"
  return `
    <tr>
      <td width="35%" style="padding:12px 16px;background:#fafaf9;${border}">
        <p style="margin:0;font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:#a8a29e;">${label}</p>
      </td>
      <td style="padding:12px 16px;${border}">
        <p style="margin:0;font-size:14px;color:#1c1917;">${value || "—"}</p>
      </td>
    </tr>
  `
}

function emailHighlightRow(label: string, value: string): string {
  return `
    <tr>
      <td width="35%" style="padding:14px 16px;background:#fef2f2;">
        <p style="margin:0;font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:#991b1b;">${label}</p>
      </td>
      <td style="padding:14px 16px;background:#fef2f2;">
        <p style="margin:0;font-size:18px;font-weight:700;color:#c0392b;">${value}</p>
      </td>
    </tr>
  `
}

// ─── Health ───────────────────────────────────────────────────────────────────

router.get("/health", (req, res) => {
  res.json({ status: "healthy", service: "contact", timestamp: new Date().toISOString() })
})

// ─────────────────────────────────────────────────────────────────────────────
// SECTION 1 — Customer Inquiry
// Generic contact form with optional file attachments (multipart/form-data)
// ─────────────────────────────────────────────────────────────────────────────

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ["image/jpeg", "image/png", "image/webp", "application/pdf"]
    allowed.includes(file.mimetype) ? cb(null, true) : cb(new Error(`Unsupported type: ${file.mimetype}`))
  },
})

router.post("/", (upload.array("files", 5) as any), async (req: any, res: any) => {
  setCors(res)

  const { firstName, lastName, email, phone, subject, message, category, location } = req.body as {
    firstName: string
    lastName: string
    email: string
    phone: string
    subject: string
    message: string
    category: string
    location: string
  }

  const toEmail = recipientForCategory(category)
  const labelParts = [category, location].filter(Boolean)
  const subjectPrefix = labelParts.length > 0 ? `[${labelParts.join(" - ")}]` : `[Contact]`
  const files = (req.files ?? []) as Express.Multer.File[]
  const attachments = files.map(f => ({ filename: f.originalname, content: f.buffer }))

  const senderBody = `
    <tr>
      <td style="padding:32px 40px 0;">
        <table width="100%" cellpadding="0" cellspacing="0">
          <tr>
            <td style="padding-bottom:16px;border-bottom:1px solid #e7e5e4;">
              <p style="margin:0 0 4px;font-size:11px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:#a8a29e;">From</p>
              <p style="margin:0;font-size:15px;color:#1c1917;">${firstName} ${lastName}</p>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 0;border-bottom:1px solid #e7e5e4;">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td width="50%" style="padding-right:16px;">
                    <p style="margin:0 0 4px;font-size:11px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:#a8a29e;">Email</p>
                    <a href="mailto:${email}" style="font-size:15px;color:#c0392b;text-decoration:none;">${email}</a>
                  </td>
                  <td width="50%">
                    <p style="margin:0 0 4px;font-size:11px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:#a8a29e;">Phone</p>
                    <a href="tel:${phone}" style="font-size:15px;color:#c0392b;text-decoration:none;">${phone}</a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 0;border-bottom:1px solid #e7e5e4;">
              <p style="margin:0 0 4px;font-size:11px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:#a8a29e;">Subject</p>
              <p style="margin:0;font-size:15px;color:#1c1917;">${subject}</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="padding:24px 40px 32px;">
        <p style="margin:0 0 12px;font-size:11px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:#a8a29e;">Message</p>
        <div style="background:#fafaf9;border-left:3px solid #c0392b;border-radius:0 8px 8px 0;padding:20px 24px;">
          <p style="margin:0;font-size:15px;line-height:1.7;color:#1c1917;white-space:pre-line;">${message}</p>
        </div>
      </td>
    </tr>
  `

  try {
    const { error } = await resend.emails.send({
      from: "Zestia Website Contact Form <noreply@forms.zorgotech.com>",
      to: toEmail,
      replyTo: email,
      subject: `${subjectPrefix} ${subject}`,
      html: emailShell(subject, subjectPrefix, `New message from ${firstName} ${lastName}`, senderBody),
      attachments,
    })

    if (error) return res.status(500).json({ error })
    return res.status(200).json({ success: true })
  } catch {
    return res.status(500).json({ error: "Internal server error" })
  }
})

router.options("/", (req, res) => {
  setCors(res)
  res.status(200).end()
})

// ─────────────────────────────────────────────────────────────────────────────
// SECTION 2 — Quote Request
// Structured JSON payload; builds and sends a formatted quote email.
// Currently handles: foodTruckInquiry
// ─────────────────────────────────────────────────────────────────────────────

interface FoodTruckQuoteBody {
  type: "foodTruckInquiry"
  firstName: string
  lastName: string
  email: string
  phone: string
  eventType: string
  eventDate: string    // YYYY-MM-DD
  startTime: string    // HH:MM
  eventLocation: string
  guests: number
  meatChoice: string
  addOns: string[]
  extraHours: number
  estimatedTotalCents: number
  estimatedTotalDollars: number
  notes: string
}

function buildFoodTruckQuoteEmail(q: FoodTruckQuoteBody): string {
  const addOnsList = Array.isArray(q.addOns) && q.addOns.length > 0
    ? q.addOns.join(", ")
    : "None"

  const serviceHoursDefault = 3
  const totalHours = serviceHoursDefault + (q.extraHours ?? 0)

  const body = `
    <!-- Spacer -->
    <tr><td style="height:8px;"></td></tr>

    ${emailSection("Contact", `
      ${emailRow("Name", `${q.firstName} ${q.lastName}`)}
      ${emailRow("Email", `<a href="mailto:${q.email}" style="color:#c0392b;text-decoration:none;">${q.email}</a>`)}
      ${emailRow("Phone", `<a href="tel:${q.phone}" style="color:#c0392b;text-decoration:none;">${q.phone}</a>`, true)}
    `)}

    ${emailSection("Event Details", `
      ${emailRow("Event type", q.eventType)}
      ${emailRow("Date", fmtDate(q.eventDate))}
      ${emailRow("Start time", fmtTime(q.startTime))}
      ${emailRow("Location", q.eventLocation, true)}
    `)}

    ${emailSection("Menu", `
      ${emailRow("Always included", "Choice of Gyro or Bowl, Side of Fries")}
      ${emailRow("Guests", String(q.guests))}
      ${emailRow("Meat choice", q.meatChoice || "Undecided")}
      ${emailRow("Add-ons", addOnsList)}
      ${emailRow("Service hours", `${totalHours} hrs (${serviceHoursDefault} included${q.extraHours > 0 ? ` + ${q.extraHours} extra` : ""})`, true)}
    `)}

    ${emailSection("Estimate", `
      ${emailHighlightRow("Estimated Total", fmtDollars(q.estimatedTotalDollars))}
    `)}

    ${q.notes ? emailSection("Additional Notes", `
      ${emailRow("Notes", q.notes, true)}
    `) : ""}

    <tr><td style="height:32px;"></td></tr>
  `

  const subjectLine = `${q.firstName} ${q.lastName} — Food Truck Quote`
  return emailShell(
    subjectLine,
    "[Food Truck Quote]",
    subjectLine,
    body,
  )
}

router.post("/quote", express.json(), async (req: any, res: any) => {
  setCors(res)

  const body = req.body as FoodTruckQuoteBody

  if (!body || body.type !== "foodTruckInquiry") {
    return res.status(400).json({ error: "Unsupported quote type" })
  }

  const { firstName, lastName, email } = body

  if (!firstName || !lastName || !email) {
    return res.status(400).json({ error: "Missing required fields" })
  }

  try {
    const { error } = await resend.emails.send({
      from: "Zestia Website Contact Form <noreply@forms.zorgotech.com>",
      to: FOOD_TRUCK_EMAIL,
      replyTo: email,
      subject: `[Food Truck Quote] ${firstName} ${lastName}`,
      html: buildFoodTruckQuoteEmail(body),
    })

    if (error) return res.status(500).json({ error })
    return res.status(200).json({ success: true })
  } catch {
    return res.status(500).json({ error: "Internal server error" })
  }
})

router.options("/quote", (req, res) => {
  setCors(res)
  res.status(200).end()
})

export default router
