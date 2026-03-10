"use client"
import { useState } from "react"
import Button from "./Button"

type FormData = {
    firstName: string
    lastName: string
    email: string
    phone: string
    subject: string
    message: string
}

async function sendEmail(data: FormData): Promise<void> {
    // TODO: replace with real email sending logic (e.g. Resend, SendGrid, etc.)
    console.log("Sending email with data:", data)
}

const inputClass = `
    w-full rounded-xl border border-stone-200 bg-white px-4 py-3
    text-stone-800 placeholder:text-stone-300
    focus:outline-none focus:ring-2 focus:ring-zestia-red-500 focus:border-transparent
    transition
`

export default function Form({ title, subtitle }: { title: string; subtitle: string }) {
    const [form, setForm] = useState<FormData>({
        firstName: "",
        lastName: "",
        email: "",
        phone: "",
        subject: "",
        message: "",
    })
    const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle")

    function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) {
        setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }))
    }

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault()
        setStatus("sending")
        try {
            await sendEmail(form)
            setStatus("sent")
            setForm({ firstName: "", lastName: "", email: "", phone: "", subject: "", message: "" })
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
                            placeholder="Kratos"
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
                            placeholder="Smith"
                            required
                            className={inputClass}
                        />
                    </div>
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
                            className={inputClass}
                        />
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
                            placeholder="(555) 000-0000"
                            required
                            className={inputClass}
                        />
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
                        placeholder="Food truck booking inquiry"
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
                        placeholder="Tell us about your event, date, number of guests..."
                        required
                        rows={5}
                        className={`${inputClass} resize-none`}
                    />
                </div>

                {/* Status messages */}
                {status === "sent" && (
                    <p className="text-green-600 font-medium">
                        Message sent! We'll be in touch soon.
                    </p>
                )}
                {status === "error" && (
                    <p className="text-zestia-red-500 font-medium">
                        Something went wrong. Please try again or call us directly.
                    </p>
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

            </form>
        </div>
    )
}