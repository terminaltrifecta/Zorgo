import { Resend } from "resend"
import express from "express"
import multer from "multer"

const router = express.Router()
const resend = new Resend(process.env.CLAWSORGO_RESEND_API_KEY)
// everybody thank gio for making our main resend on his personal account

const CONTACT_EMAIL = "info@gozestia.com" // until we use this in other franchises

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        const allowed = ["image/jpeg", "image/png", "image/webp", "application/pdf"]
        allowed.includes(file.mimetype) ? cb(null, true) : cb(new Error(`Unsupported type: ${file.mimetype}`))
    },
})

const CORS_HEADERS = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
}

router.get("/health", (req, res) => {
    res.json({ status: "healthy", service: "contact", timestamp: new Date().toISOString() })
})

router.post("https://api.zorgotech.com/contact", (upload.array("files", 5) as any), async (req: any, res: any) => {
    Object.entries(CORS_HEADERS).forEach(([k, v]) => res.setHeader(k, v))

    const { firstName, lastName, email, phone, subject, message, category } = req.body

    const subjectPrefix = category ? `[${category}]` : `[Contact]`
    const files = (req.files ?? []) as Express.Multer.File[]

    const attachments = files.map(f => ({
        filename: f.originalname,
        content: f.buffer,
    }))

    // todo: make this a bit more generic, works for just zestia just fine
    try {
        const { error } = await resend.emails.send({
            from: "Zestia Website Contact Form <noreply@forms.zorgotech.com>",
            to: CONTACT_EMAIL,
            replyTo: email,
            subject: `${subjectPrefix} ${subject}`,
            html: `
            <!DOCTYPE html>
            <html lang="en">
            <head>
              <meta charset="UTF-8" />
              <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
              <title>${subject}</title>
            </head>
            <body style="margin:0;padding:0;background:#f5f5f4;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;">
            
              <table width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f4;padding:40px 0;">
                <tr>
                  <td align="center">
                    <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.06);max-width:600px;width:100%;">
            
                      <!-- Header -->
                      <tr>
                        <td style="background:#c0392b;padding:28px 40px;">
                          <p style="margin:0;font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:rgba(255,255,255,0.7);">
                            ${category ? `[${category}]` : '[Contact]'}
                          </p>
                          <h1 style="margin:6px 0 0;font-size:22px;font-weight:700;color:#ffffff;">
                            New message from ${firstName} ${lastName}
                          </h1>
                        </td>
                      </tr>
            
                      <!-- Sender details -->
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
            
                      <!-- Message body -->
                      <tr>
                        <td style="padding:24px 40px 32px;">
                          <p style="margin:0 0 12px;font-size:11px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:#a8a29e;">Message</p>
                          <div style="background:#fafaf9;border-left:3px solid #c0392b;border-radius:0 8px 8px 0;padding:20px 24px;">
                            <p style="margin:0;font-size:15px;line-height:1.7;color:#1c1917;white-space:pre-line;">${message}</p>
                          </div>
                        </td>
                      </tr>
            
                      <!-- Reply notice -->
                      <tr>
                        <td style="padding:0 40px 24px;">
                          <table width="100%" cellpadding="0" cellspacing="0">
                            <tr>
                              <td style="background:#fef3c7;border-radius:8px;padding:14px 18px;">
                                <p style="margin:0;font-size:13px;color:#92400e;line-height:1.5;">
                                  ⚠️ Do not reply directly to this email.
                                  Reply to <a href="mailto:${email}" style="color:#92400e;font-weight:700;">${email}</a> instead.
                                </p>
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>
            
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
            `,
            attachments,
        })

        if (error) return res.status(500).json({ error })
        return res.status(200).json({ success: true })
    } catch (err) {
        return res.status(500).json({ error: "Internal server error" })
    }
})

router.options("/", (req, res) => {
    Object.entries(CORS_HEADERS).forEach(([k, v]) => res.setHeader(k, v))
    res.status(200).end()
})

export default router