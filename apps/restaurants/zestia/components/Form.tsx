"use client"
import { useState } from "react"

// Usage:
// <Form title="Book our food truck" subtitle="..." />
// <Form title="Book our food truck" subtitle="..." allowAttachments />

const LOCATIONS = ["Warren", "Grosse Pointe", "Clinton Township"]
type Location = (typeof LOCATIONS)[number]

type FormData = {
    firstName: string
    lastName: string
    email: string
    phone: string
    location: Location | ""
    subject: string
    message: string
}

// --- Sanitizers ---
function sanitizePhone(raw: string): string {
    // Strip everything except digits, +, (, ), spaces, hyphens
    const stripped = raw.replace(/[^\d+() -]/g, "")
    // Auto-format US numbers as (555) 000-0000
    const digits = stripped.replace(/\D/g, "")
    if (digits.length <= 3) return digits
    if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`
    if (digits.length <= 10) return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6, 10)}` // cap at 10 digits
}

function sanitizeEmail(raw: string): string {
    // Lowercase, strip whitespace and any characters illegal in emails
    return raw.toLowerCase().trim().replace(/[^a-z0-9@._+\-]/g, "")
}

function sanitizeText(raw: string): string {
    // Strip HTML tags and leading/trailing whitespace
    return raw.replace(/<[^>]*>/g, "").trimStart()
}

function validateEmail(email: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

function validatePhone(phone: string): boolean {
    return phone.replace(/\D/g, "").length >= 10
}

// --- Styles ---
const inputClass = `
    w-full rounded-xl border border-stone-200 bg-white px-4 py-3
    text-stone-800 placeholder:text-stone-300
    focus:outline-none focus:ring-2 focus:ring-zestia-red-500 focus:border-transparent
    transition
`

const errorClass = "text-xs text-zestia-red-500 mt-1 font-medium"

type Props = {
    title: string
    subtitle: string
    allowAttachments?: boolean
    category: string  // e.g. "Food Truck Inquiry", "Resume", "General"
}

export default function Form({ title, subtitle, allowAttachments = false, category }: Props) {
    const [form, setForm] = useState<FormData>({
        firstName: "",
        lastName: "",
        email: "",
        phone: "",
        location: "",
        subject: "",
        message: "",
    })
    const [files, setFiles] = useState<FileList | null>(null)
    const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof FormData, string>>>({})
    const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle")

    function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) {
        const { name, value } = e.target

        let sanitized = value
        if (name === "phone") sanitized = sanitizePhone(value)
        else if (name === "email") sanitized = sanitizeEmail(value)
        else sanitized = sanitizeText(value)

        setForm((prev) => ({ ...prev, [name]: sanitized }))

        // Clear field error on change
        if (fieldErrors[name as keyof FormData]) {
            setFieldErrors((prev) => ({ ...prev, [name]: undefined }))
        }
    }

    function validate(): boolean {
        const errors: Partial<Record<keyof FormData, string>> = {}
        if (!validateEmail(form.email)) errors.email = "Please enter a valid email address."
        if (!validatePhone(form.phone)) errors.phone = "Please enter a valid 10-digit phone number."
        if (!form.location) errors.location = "Please select a location."
        setFieldErrors(errors)
        return Object.keys(errors).length === 0
    }

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault()
        if (!validate()) return

        setStatus("sending")
        try {
            const body = new FormData()
            Object.entries(form).forEach(([k, v]) => body.append(k, v))
            if (allowAttachments && files) {
                Array.from(files).forEach((f) => body.append("files", f))
            }
            body.append("category", category)

            // make this dynamic
            const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/contact`, {
                method: "POST",
                body,
            })
            if (!res.ok) throw new Error("Failed to send")

            setStatus("sent")
            setForm({ firstName: "", lastName: "", email: "", phone: "", location: "", subject: "", message: "" })
            setFiles(null)
        } catch {
            setStatus("error")
        }
    }

    return (
        <div className="w-full px-6 md:px-16 space-y-8">
            <div className="space-y-2">
                <h1 className="text-[5vh]">{title}</h1>
                <h2 className="text-[3vh] text-zestia-gray-500 font-normal">{subtitle}</h2>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">

                {/* Name row */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                        <label className="text-sm font-semibold text-stone-500 uppercase tracking-widest">
                            First name <span className="text-zestia-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            name="firstName"
                            value={form.firstName}
                            onChange={handleChange}
                            placeholder="Yiannis"
                            required
                            className={inputClass}
                        />
                    </div>
                    <div className="space-y-1">
                        <label className="text-sm font-semibold text-stone-500 uppercase tracking-widest">
                            Last name <span className="text-zestia-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            name="lastName"
                            value={form.lastName}
                            onChange={handleChange}
                            placeholder="Papadopoulos"
                            required
                            className={inputClass}
                        />
                    </div>
                </div>

                {/* Location — required */}
                <div className="space-y-1">
                    <label className="text-sm font-semibold text-stone-500 uppercase tracking-widest">
                        Location <span className="text-zestia-red-500">*</span>
                    </label>
                    <select
                        name="location"
                        value={form.location}
                        onChange={handleChange}
                        required
                        className={`${inputClass} ${fieldErrors.location ? "border-zestia-red-500" : ""}`}
                    >
                        <option value="">Select a location</option>
                        {LOCATIONS.map((loc) => (
                            <option key={loc} value={loc}>
                                {loc}
                            </option>
                        ))}
                    </select>
                    {fieldErrors.location && <p className={errorClass}>{fieldErrors.location}</p>}
                </div>

                {/* Email + Phone row */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                        <label className="text-sm font-semibold text-stone-500 uppercase tracking-widest">
                            Email <span className="text-zestia-red-500">*</span>
                        </label>
                        <input
                            type="email"
                            name="email"
                            value={form.email}
                            onChange={handleChange}
                            placeholder="jane@example.com"
                            required
                            className={`${inputClass} ${fieldErrors.email ? "border-zestia-red-500" : ""}`}
                        />
                        {fieldErrors.email && <p className={errorClass}>{fieldErrors.email}</p>}
                    </div>
                    <div className="space-y-1">
                        <label className="text-sm font-semibold text-stone-500 uppercase tracking-widest">
                            Phone <span className="text-zestia-red-500">*</span>
                        </label>
                        <input
                            type="tel"
                            name="phone"
                            value={form.phone}
                            onChange={handleChange}
                            placeholder="(586) 313-2480"
                            required
                            className={`${inputClass} ${fieldErrors.phone ? "border-zestia-red-500" : ""}`}
                        />
                        {fieldErrors.phone && <p className={errorClass}>{fieldErrors.phone}</p>}
                    </div>
                </div>

                {/* Subject */}
                <div className="space-y-1">
                    <label className="text-sm font-semibold text-stone-500 uppercase tracking-widest">
                        Subject <span className="text-zestia-red-500">*</span>
                    </label>
                    <input
                        type="text"
                        name="subject"
                        value={form.subject}
                        onChange={handleChange}
                        placeholder="I have a question"
                        required
                        className={inputClass}
                    />
                </div>

                {/* Message */}
                <div className="space-y-1">
                    <label className="text-sm font-semibold text-stone-500 uppercase tracking-widest">
                        Message <span className="text-zestia-red-500">*</span>
                    </label>
                    <textarea
                        name="message"
                        value={form.message}
                        onChange={handleChange}
                        placeholder="Dear Zestia..."
                        required
                        rows={5}
                        className={`${inputClass} resize-none`}
                    />
                </div>

                {/* Attachments — only rendered when allowAttachments prop is set */}
                {allowAttachments && (
                    <div className="space-y-1">
                        <label className="text-sm font-semibold text-stone-500 uppercase tracking-widest">
                            Attachments <span className="text-stone-300">(optional)</span>
                        </label>
                        <input
                            type="file"
                            multiple
                            accept="image/jpeg,image/png,image/webp,application/pdf"
                            onChange={(e) => setFiles(e.target.files)}
                            className="w-full text-sm text-stone-500
                                       file:mr-4 file:py-2 file:px-4 file:rounded-lg
                                       file:border-0 file:font-semibold
                                       file:bg-zestia-red-500 file:text-white
                                       hover:file:bg-zestia-red-600 file:transition"
                        />
                        <p className="text-xs text-stone-400">PDF or images · up to 5 files · up to 10MB each</p>
                    </div>
                )}


                {/* Submit */}
                <div className="pt-2">
                    <button
                        type="submit"
                        disabled={status === "sending"}
                        className="
                            w-full sm:w-auto px-8 py-3 rounded-xl
                            bg-zestia-red-500 text-white font-bold text-base
                            hover:bg-zestia-red-600 active:scale-95
                            disabled:opacity-50 disabled:cursor-not-allowed
                            transition
                        "
                    >
                        {status === "sending" ? "Sending…" : "Send your message"}
                    </button>
                </div>

                {status === "sent" && (
                    <p className="text-green-600 font-medium">
                        Message sent! We'll be in touch soon.
                    </p>
                )}
                {status === "error" && (
                    <p className="text-zestia-red-500 font-medium">
                        Something went wrong. Please try again later, or call us directly.
                    </p>
                )}


            </form>
        </div>
    )
}