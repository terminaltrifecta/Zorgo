import type { ContactCategory } from "@zorgo/universal/schemas/userSettingsSchema";

export function normalizeFormField(value: unknown): string {
  if (Array.isArray(value)) return normalizeFormField(value[0]);
  if (value == null) return "";
  return String(value).trim();
}

/** The general contact form's free-text `category` field, mapped to the two built-in
 * capability-gated inboxes. Anything unrecognized lands with general questions rather
 * than being dropped. */
export function normalizeContactCategory(category: unknown): ContactCategory {
  const c = normalizeFormField(category).toLowerCase();
  if (c.includes("job") || c.includes("career") || c.includes("resume") || c.includes("application"))
    return "careers";
  return "questions";
}

export function fmtDate(raw: string): string {
  if (!raw) return raw;
  const [y, mo, d] = raw.split("-");
  return `${mo}/${d}/${y}`;
}

export function fmtTime(raw: string): string {
  if (!raw) return raw;
  const [hStr, mStr] = raw.split(":");
  const h = parseInt(hStr);
  const period = h >= 12 ? "PM" : "AM";
  const hour = h % 12 || 12;
  return `${hour}:${mStr} ${period}`;
}

export function addHoursToTime(raw: string, hoursToAdd: number): string {
  if (!raw) return raw;
  const [hStr, mStr] = raw.split(":");
  const hours = Number(hStr);
  const minutes = Number(mStr);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes) || !Number.isFinite(hoursToAdd)) return raw;

  const totalMinutes = hours * 60 + minutes + Math.round(hoursToAdd * 60);
  const wrappedMinutes = ((totalMinutes % 1440) + 1440) % 1440;
  const nextHours = Math.floor(wrappedMinutes / 60);
  const nextMinutes = wrappedMinutes % 60;

  return `${String(nextHours).padStart(2, "0")}:${String(nextMinutes).padStart(2, "0")}`;
}

/** `instanceof Blob`, not `instanceof File` — `File` only became a Node global in v20,
 * so referencing it directly on older runtimes throws `ReferenceError: File is not
 * defined`. `Blob` has been a Node global since v18.0.0, and `File` always extends it. */
export function isUploadedFile(value: unknown): value is File {
  return value instanceof Blob;
}

export function fmtCents(cents: number): string {
  return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
}

export function fmtDollars(dollars: number): string {
  return dollars.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });
}
