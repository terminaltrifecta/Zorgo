import express from "express"
import multer from "multer"
import { Resend } from "resend"
import { FOOD_TRUCK_EMAIL } from "./constants"
import { buildContactFormEmail } from "./emails/contact-form"
import { buildFoodTruckQuoteEmail } from "./emails/food-truck-quote"
import { isValidFoodTruckQuoteBody, previewQuoteFromQuery } from "./quote/preview"
import { recipientForCategory, setCors } from "./utils"

const router = express.Router()
const resend = new Resend(process.env.CLAWSORGO_RESEND_API_KEY)

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ["image/jpeg", "image/png", "image/webp", "application/pdf"]
    allowed.includes(file.mimetype) ? cb(null, true) : cb(new Error(`Unsupported type: ${file.mimetype}`))
  },
})

router.get("/health", (req, res) => {
  res.json({ status: "healthy", service: "contact", timestamp: new Date().toISOString() })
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
  const subjectPrefix = labelParts.length > 0 ? `[${labelParts.join(" - ")}]` : "[Contact]"
  const files = (req.files ?? []) as Express.Multer.File[]
  const attachments = files.map(f => ({ filename: f.originalname, content: f.buffer }))

  try {
    const { error } = await resend.emails.send({
      from: "Zestia Website Contact Form <noreply@forms.zorgotech.com>",
      to: toEmail,
      replyTo: email,
      subject: `${subjectPrefix} ${subject}`,
      html: buildContactFormEmail({
        firstName,
        lastName,
        email,
        phone,
        subject,
        subjectPrefix,
        message,
      }),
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

router.get("/quote/preview", (req: any, res: any) => {
  setCors(res)

  res.setHeader("Content-Type", "text/html; charset=utf-8")
  return res.status(200).send(buildFoodTruckQuoteEmail(previewQuoteFromQuery(req.query)))
})

router.post("/quote/preview", express.json(), (req: any, res: any) => {
  setCors(res)

  const body = req.body
  if (!isValidFoodTruckQuoteBody(body)) {
    return res.status(400).json({ error: "Unsupported quote type" })
  }

  res.setHeader("Content-Type", "text/html; charset=utf-8")
  return res.status(200).send(buildFoodTruckQuoteEmail(body))
})

router.post("/quote", express.json(), async (req: any, res: any) => {
  setCors(res)

  const body = req.body
  if (!isValidFoodTruckQuoteBody(body)) {
    console.error("[contact/quote] Unsupported quote body", body)
    return res.status(400).json({ error: "Unsupported quote type" })
  }

  const { firstName, lastName, email } = body

  try {
    const { error } = await resend.emails.send({
      from: "Zestia Website Contact Form <noreply@forms.zorgotech.com>",
      to: FOOD_TRUCK_EMAIL,
      replyTo: email,
      subject: `[Food Truck Quote] ${firstName} ${lastName}`,
      html: buildFoodTruckQuoteEmail(body),
    })

    if (error) {
      console.error("[contact/quote] Resend send failed", {
        email,
        recipient: FOOD_TRUCK_EMAIL,
        resendError: error,
      })
      return res.status(500).json({ error: "Email send failed", details: error })
    }
    return res.status(200).json({ success: true })
  } catch (err) {
    console.error("[contact/quote] Unexpected send exception", {
      email,
      recipient: FOOD_TRUCK_EMAIL,
      error: err,
    })
    return res.status(500).json({ error: "Internal server error" })
  }
})

router.options("/quote", (req, res) => {
  setCors(res)
  res.status(200).end()
})

router.options("/quote/preview", (req, res) => {
  setCors(res)
  res.status(200).end()
})

export default router
