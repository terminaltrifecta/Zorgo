import { emailShell } from "./primitives"

interface ContactFormEmailArgs {
  firstName: string
  lastName: string
  email: string
  phone: string
  subject: string
  subjectPrefix: string
  message: string
}

export function buildContactFormEmail(args: ContactFormEmailArgs): string {
  const { firstName, lastName, email, phone, subject, subjectPrefix, message } = args

  const body = `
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

  return emailShell(subject, subjectPrefix, `New message from ${firstName} ${lastName}`, body)
}
