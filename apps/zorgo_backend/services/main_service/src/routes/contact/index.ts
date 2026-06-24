import { Hono } from "hono";
import { Resend } from "resend";
import { FOOD_TRUCK_EMAIL } from "./constants";
import { buildContactFormEmail } from "./emails/contact-form";
import { buildFoodTruckQuoteEmail } from "./emails/food-truck-quote";
import { isValidFoodTruckQuoteBody, previewQuoteFromQuery } from "./quote/preview";
import { recipientForCategory } from "./utils";
import { log } from "../../server";
import type { AppEnv } from "../../middleware/auth";

const app = new Hono<AppEnv>();
const resend = new Resend(process.env.CLAWSORGO_RESEND_API_KEY);

// Contact form — accepts multipart/form-data with optional file attachments
app.post("/", async (c) => {
  const body = await c.req.parseBody({ all: true });

  const firstName = String(body["firstName"] ?? "");
  const lastName = String(body["lastName"] ?? "");
  const email = String(body["email"] ?? "");
  const phone = String(body["phone"] ?? "");
  const subject = String(body["subject"] ?? "");
  const message = String(body["message"] ?? "");
  const category = String(body["category"] ?? "");
  const location = String(body["location"] ?? "");

  const toEmail = recipientForCategory(category);
  const labelParts = [category, location].filter(Boolean);
  const subjectPrefix = labelParts.length > 0 ? `[${labelParts.join(" - ")}]` : "[Contact]";

  const rawFiles = body["files"];
  const fileList = Array.isArray(rawFiles) ? rawFiles : rawFiles ? [rawFiles] : [];
  const attachments = await Promise.all(
    fileList
      .filter((f): f is File => f instanceof File)
      .map(async (f) => ({
        filename: f.name,
        content: Buffer.from(await f.arrayBuffer()),
      })),
  );

  const { error } = await resend.emails.send({
    from: "Zestia Website Contact Form <noreply@forms.zorgotech.com>",
    to: toEmail,
    replyTo: email,
    subject: `${subjectPrefix} ${subject}`,
    html: buildContactFormEmail({ firstName, lastName, email, phone, subject, subjectPrefix, message }),
    attachments,
  });

  if (error) return c.json({ error }, 500);
  return c.json({ success: true });
});

app.get("/quote/preview", (c) => {
  return c.html(buildFoodTruckQuoteEmail(previewQuoteFromQuery(c.req.query() as any)));
});

app.post("/quote/preview", async (c) => {
  const body = await c.req.json();
  if (!isValidFoodTruckQuoteBody(body)) return c.json({ error: "Unsupported quote type" }, 400);
  return c.html(buildFoodTruckQuoteEmail(body));
});

app.post("/quote", async (c) => {
  const body = await c.req.json();
  if (!isValidFoodTruckQuoteBody(body)) {
    log.error({ body }, "[contact/quote] Unsupported quote body");
    return c.json({ error: "Unsupported quote type" }, 400);
  }

  const { firstName, lastName, email } = body;

  const { error } = await resend.emails.send({
    from: "Zestia Website Contact Form <noreply@forms.zorgotech.com>",
    to: FOOD_TRUCK_EMAIL,
    replyTo: email,
    subject: `[Food Truck Quote] ${firstName} ${lastName}`,
    html: buildFoodTruckQuoteEmail(body),
  });

  if (error) {
    log.error({ email, recipient: FOOD_TRUCK_EMAIL, resendError: error }, "[contact/quote] Resend send failed");
    return c.json({ error: "Email send failed", details: error }, 500);
  }

  return c.json({ success: true });
});

export default app;
