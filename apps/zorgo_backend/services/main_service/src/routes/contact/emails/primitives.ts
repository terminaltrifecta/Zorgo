export function emailShell(title: string, subjectPrefix: string, senderName: string, body: string): string {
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
              ${body}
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

export function emailSection(label: string, rows: string): string {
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

export function emailRow(label: string, value: string, last = false): string {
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

export function emailHighlightRow(label: string, value: string): string {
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

export function emailInvoiceRow(label: string, detail: string, amount: string, last = false): string {
  const border = last ? "" : "border-bottom:1px solid #e7e5e4;"
  return `
    <tr>
      <td width="35%" style="padding:12px 16px;background:#fafaf9;${border}">
        <p style="margin:0;font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:#a8a29e;">${label}</p>
      </td>
      <td style="padding:12px 16px;${border}">
        <table width="100%" cellpadding="0" cellspacing="0">
          <tr>
            <td style="padding:0 12px 0 0;">
              <p style="margin:0;font-size:14px;color:#57534e;">${detail || "—"}</p>
            </td>
            <td align="right" style="padding:0;white-space:nowrap;">
              <p style="margin:0;font-size:14px;font-weight:700;color:#1c1917;">${amount || "—"}</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  `
}
