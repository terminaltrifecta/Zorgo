"use client"

import { useEffect, useRef, useState } from "react"
import { foodTruckInfo, foodTruckBase } from "@/lib/foodTruck"

// ─── Types ───────────────────────────────────────────────────────────────────

type MeatChoice = "Default" | "Pork" | "Undecided"

const MEAT_CHOICES: MeatChoice[] = ["Default", "Pork", "Undecided"]

const EVENT_TYPES = [
    "Private Party",
    "Corporate Event",
    "Public Event",
    "Other",
]

// ─── Formatting helpers ───────────────────────────────────────────────────────

function fmt(cents: number) {
    return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" })
}

function fmtWhole(dollars: number) {
    return dollars.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 })
}

// ─── Sanitizers ───────────────────────────────────────────────────────────────

function sanitizePhone(raw: string): string {
    const digits = raw.replace(/\D/g, "")
    if (digits.length <= 3) return digits
    if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`
    if (digits.length <= 10) return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6, 10)}`
}

function sanitizeEmail(raw: string): string {
    return raw.toLowerCase().trim().replace(/[^a-z0-9@._+\-]/g, "")
}

function sanitizeText(raw: string): string {
    return raw.replace(/<[^>]*>/g, "").trimStart()
}

// ─── Validation ───────────────────────────────────────────────────────────────

function validateEmail(email: string) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

function validatePhone(phone: string) {
    return phone.replace(/\D/g, "").length >= 10
}

// ─── Sub-components ───────────────────────────────────────────────────────────

const inputClass =
    "w-full rounded-xl border border-stone-200 bg-white px-4 py-3 text-stone-800 placeholder:text-stone-300 focus:outline-none focus:ring-2 focus:ring-zestia-red-500 focus:border-transparent transition"

const errorClass = "text-xs text-zestia-red-500 mt-1 font-medium"


function FieldLabel({ children, required }: { children: React.ReactNode; required?: boolean }) {
    return (
        <label className="text-sm font-semibold text-stone-500 uppercase tracking-widest">
            {children}
            {required && <span className="text-zestia-red-500 ml-1">*</span>}
        </label>
    )
}

type CalcRowProps = { label: string; value: string; isTotal?: boolean }

function CalcRow({ label, value, isTotal }: CalcRowProps) {
    if (isTotal) {
        return (
            <div className="flex items-center justify-between pt-3 mt-1 border-t-2 border-zestia-red-500">
                <span className="font-extrabold text-stone-800 text-base uppercase tracking-wide">Estimated Total</span>
                <span className="font-extrabold text-zestia-red-500 text-xl">{value}</span>
            </div>
        )
    }
    return (
        <div className="flex items-center justify-between py-1.5 border-b border-stone-100">
            <span className="text-xs text-stone-500">{label}</span>
            <span className="text-xs font-semibold text-stone-700">{value}</span>
        </div>
    )
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function FoodTruckQuoteForm() {
    const { meta, addOns } = foodTruckInfo
    const { basePricePerPerson, includes } = foodTruckBase

    // Contact
    const [firstName, setFirstName] = useState("")
    const [lastName, setLastName] = useState("")
    const [email, setEmail] = useState("")
    const [phone, setPhone] = useState("")

    // Event details
    const [eventType, setEventType] = useState("")
    const [eventDate, setEventDate] = useState("")
    const [startTime, setStartTime] = useState("")
    const [eventLocation, setEventLocation] = useState("")

    // Menu
    const [guestsStr, setGuestsStr] = useState("50")
    const [meatChoice, setMeatChoice] = useState<MeatChoice | "">("")
    const [selectedAddOns, setSelectedAddOns] = useState<Set<string>>(new Set())
    const [extraHours, setExtraHours] = useState(0)

    // Misc
    const [notes, setNotes] = useState("")
    const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
    const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle")

    // Google Places ref
    const locationInputRef = useRef<HTMLInputElement>(null)

    useEffect(() => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const win = window as any

        function initAutocomplete() {
            if (!locationInputRef.current || !win.google) return
            const autocomplete = new win.google.maps.places.Autocomplete(locationInputRef.current, {
                types: ["establishment", "geocode"],
                componentRestrictions: { country: "us" },
                fields: ["formatted_address", "name"],
            })
            autocomplete.addListener("place_changed", () => {
                const place = autocomplete.getPlace()
                const value =
                    place.name && place.formatted_address
                        ? `${place.name}, ${place.formatted_address}`
                        : place.formatted_address ?? place.name ?? ""
                setEventLocation(value)
            })
        }

        if (win.google) {
            initAutocomplete()
        } else {
            window.addEventListener("google-maps-loaded", initAutocomplete, { once: true })
        }
    }, [])

    // ─── Pricing calculations ─────────────────────────────────────────────────

    const guests = parseInt(guestsStr) || 0
    const safeGuests = Math.max(1, guests)

    const addOnSubtotalCents = addOns
        .filter((a) => selectedAddOns.has(a.item))
        .reduce((sum, a) => sum + a.pricePerPerson, 0)

    const perPersonCents = basePricePerPerson + addOnSubtotalCents
    const foodSubtotalCents = perPersonCents * safeGuests
    const serviceFeeCents = foodSubtotalCents * (meta.serviceFee / 100)
    const taxCents = (foodSubtotalCents + serviceFeeCents) * (meta.salesTax / 100)
    const extraHoursCents = extraHours * meta.additionalHoursRate
    const rawTotalCents = foodSubtotalCents + serviceFeeCents + taxCents + extraHoursCents
    const grandTotalDollars = Math.ceil(rawTotalCents / 100)
    const belowMinimum = rawTotalCents < meta.minimumBookingFee

    // ─── Handlers ─────────────────────────────────────────────────────────────

    function toggleAddOn(name: string) {
        setSelectedAddOns((prev) => {
            const next = new Set(prev)
            next.has(name) ? next.delete(name) : next.add(name)
            return next
        })
    }

    function clearError(field: string) {
        setFieldErrors((prev) => {
            const next = { ...prev }
            delete next[field]
            return next
        })
    }

    function validate(): boolean {
        const errors: Record<string, string> = {}
        if (!firstName.trim()) errors.firstName = "Required."
        if (!lastName.trim()) errors.lastName = "Required."
        if (!eventType) errors.eventType = "Please select an event type."
        if (!eventDate) errors.eventDate = "Required."
        if (!startTime) errors.startTime = "Required."
        if (!eventLocation.trim()) errors.eventLocation = "Please enter or select a location."
        if (!meatChoice) errors.meatChoice = "Please select a meat (or choose Undecided)."
        if (!validateEmail(email)) errors.email = "Please enter a valid email address."
        if (!validatePhone(phone)) errors.phone = "Please enter a valid 10-digit phone number."
        setFieldErrors(errors)
        return Object.keys(errors).length === 0
    }

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault()
        if (!validate()) return

        setStatus("sending")
        try {
            const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/contact/quote`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    type: "foodTruckInquiry",
                    firstName: sanitizeText(firstName),
                    lastName: sanitizeText(lastName),
                    email: sanitizeEmail(email),
                    phone: sanitizePhone(phone),
                    eventType,
                    eventDate,
                    startTime,
                    eventLocation,
                    guests: safeGuests,
                    meatChoice: meatChoice || "Undecided",
                    addOns: [...selectedAddOns],
                    extraHours,
                    estimatedTotalCents: rawTotalCents,
                    estimatedTotalDollars: grandTotalDollars,
                    notes: notes.trim(),
                }),
            })
            if (!res.ok) throw new Error("Failed to send")

            setStatus("sent")
        } catch {
            setStatus("error")
        }
    }

    if (status === "sent") {
        return (
            <div className="w-[90vw] mx-auto bg-white rounded-xl border border-stone-200 p-10 text-center space-y-4">
                <h3 className="text-2xl font-extrabold text-stone-800">We got your request!</h3>
                <p className="text-stone-500 max-w-md mx-auto">
                    Thanks, {firstName}! We'll review your quote and get back to you at{" "}
                    <span className="font-semibold text-stone-700">{email}</span> as soon as possible.
                </p>
            </div>
        )
    }

    return (
        <form
            onSubmit={handleSubmit}
            className="w-[90vw] mx-auto bg-white rounded-xl border border-stone-200 p-6 md:p-10 space-y-10"
        >
            <div>
                <h2 className="text-zestia-red-500 font-extrabold text-3xl">Private Event Booking Form</h2>
                <p className="text-stone-500 mt-1 text-sm">
                    Tell us about your event and we'll be in touch with you ASAP!
                </p>
            </div>

            <div className="space-y-4">

                {/* Name */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                        <FieldLabel required>First name</FieldLabel>
                        <input
                            type="text"
                            value={firstName}
                            onChange={(e) => { setFirstName(sanitizeText(e.target.value)); clearError("firstName") }}
                            placeholder="Yiannis"
                            className={`${inputClass} ${fieldErrors.firstName ? "border-zestia-red-500" : ""}`}
                        />
                        {fieldErrors.firstName && <p className={errorClass}>{fieldErrors.firstName}</p>}
                    </div>
                    <div className="space-y-1">
                        <FieldLabel required>Last name</FieldLabel>
                        <input
                            type="text"
                            value={lastName}
                            onChange={(e) => { setLastName(sanitizeText(e.target.value)); clearError("lastName") }}
                            placeholder="Papadopoulos"
                            className={`${inputClass} ${fieldErrors.lastName ? "border-zestia-red-500" : ""}`}
                        />
                        {fieldErrors.lastName && <p className={errorClass}>{fieldErrors.lastName}</p>}
                    </div>
                </div>

                {/* Event type */}
                <div className="space-y-1">
                    <FieldLabel required>Event type</FieldLabel>
                    <select
                        value={eventType}
                        onChange={(e) => { setEventType(e.target.value); clearError("eventType") }}
                        className={`${inputClass} ${fieldErrors.eventType ? "border-zestia-red-500" : ""}`}
                    >
                        <option value="">Select an event type</option>
                        {EVENT_TYPES.map((t) => (
                            <option key={t} value={t}>{t}</option>
                        ))}
                    </select>
                    {fieldErrors.eventType && <p className={errorClass}>{fieldErrors.eventType}</p>}
                </div>

                {/* Date + Time */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                        <FieldLabel required>Event date</FieldLabel>
                        <input
                            type="date"
                            value={eventDate}
                            min={new Date().toISOString().split("T")[0]}
                            onChange={(e) => { setEventDate(e.target.value); clearError("eventDate") }}
                            className={`${inputClass} ${fieldErrors.eventDate ? "border-zestia-red-500" : ""}`}
                        />
                        {fieldErrors.eventDate && <p className={errorClass}>{fieldErrors.eventDate}</p>}
                    </div>
                    <div className="space-y-1">
                        <FieldLabel required>Start time</FieldLabel>
                        <input
                            type="time"
                            value={startTime}
                            onChange={(e) => { setStartTime(e.target.value); clearError("startTime") }}
                            className={`${inputClass} ${fieldErrors.startTime ? "border-zestia-red-500" : ""}`}
                        />
                        {fieldErrors.startTime && <p className={errorClass}>{fieldErrors.startTime}</p>}
                    </div>
                </div>

                {/* Location */}
                <div className="space-y-1">
                    <FieldLabel required>Event location</FieldLabel>
                    <input
                        ref={locationInputRef}
                        type="text"
                        defaultValue={eventLocation}
                        onChange={(e) => { setEventLocation(e.target.value); clearError("eventLocation") }}
                        placeholder="Search for a venue or enter an address…"
                        className={`${inputClass} ${fieldErrors.eventLocation ? "border-zestia-red-500" : ""}`}
                    />
                    {fieldErrors.eventLocation && <p className={errorClass}>{fieldErrors.eventLocation}</p>}
                </div>
            </div>

            {/* ── Section 2: Build your menu ── */}
            <div className="space-y-5">

                <div className="space-y-1">
                    <FieldLabel required>Number of guests</FieldLabel>
                    <input
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        value={guestsStr}
                        onChange={(e) => setGuestsStr(e.target.value.replace(/[^0-9]/g, ""))}
                        className={inputClass}
                    />
                </div>

                {/* Meat choice */}
                <div className="space-y-2">
                    <FieldLabel required>Choice of meat</FieldLabel>
                    <p className="text-stone-500 mt-1 text-sm">
                        Chicken, Lamb and Falafel are always included by default.
                    </p>
                    <div className="flex flex-wrap gap-2">
                        {MEAT_CHOICES.map((m) => (
                            <button
                                key={m}
                                type="button"
                                onClick={() => { setMeatChoice(m === meatChoice ? "" : m); clearError("meatChoice") }}
                                className={`px-4 py-2 rounded-full text-sm font-semibold border transition-colors duration-150 ${meatChoice === m
                                    ? "bg-zestia-red-500 border-zestia-red-500 text-white"
                                    : "border-stone-200 text-stone-600 hover:border-zestia-red-500 hover:text-zestia-red-500"
                                    }`}
                            >
                                {m}
                            </button>
                        ))}
                    </div>
                    {fieldErrors.meatChoice && <p className={errorClass}>{fieldErrors.meatChoice}</p>}
                </div>

                {/* Add-ons */}
                <div className="space-y-2">
                    <FieldLabel>Add-ons</FieldLabel>
                    <div className="space-y-2">
                        {addOns.map((addOn) => {
                            const checked = selectedAddOns.has(addOn.item)
                            return (
                                <label
                                    key={addOn.item}
                                    className={`flex items-center justify-between gap-3 px-4 py-3 rounded-lg border cursor-pointer select-none transition-colors duration-150 ${checked
                                        ? "border-zestia-red-500 bg-red-50"
                                        : "border-stone-200 hover:border-stone-300"
                                        }`}
                                >
                                    <div className="flex items-center gap-3">
                                        <input
                                            type="checkbox"
                                            checked={checked}
                                            onChange={() => toggleAddOn(addOn.item)}
                                            className="accent-zestia-red-500 w-4 h-4 shrink-0"
                                        />
                                        <span className={`text-sm font-semibold ${checked ? "text-zestia-red-500" : "text-stone-600"}`}>
                                            {addOn.item}
                                        </span>
                                    </div>
                                    <span className="text-sm text-stone-400 shrink-0">
                                        +{fmt(addOn.pricePerPerson)}/person
                                    </span>
                                </label>
                            )
                        })}
                    </div>
                </div>

                {/* Extra hours */}
                <div className="space-y-1">
                    <FieldLabel>
                        Additional hours
                        <span className="ml-2 text-stone-400 font-normal normal-case text-xs">
                            (beyond {meta.defaultServiceHours} hrs included)
                        </span>
                    </FieldLabel>
                    <div className="flex items-center gap-3">
                        <button
                            type="button"
                            onClick={() => setExtraHours(Math.max(0, extraHours - 1))}
                            className="w-10 h-10 rounded-full border border-stone-200 text-stone-600 font-bold text-lg flex items-center justify-center hover:border-zestia-red-500 hover:text-zestia-red-500 transition-colors"
                            aria-label="Decrease hours"
                        >
                            −
                        </button>
                        <span className="text-stone-800 font-extrabold text-xl w-8 text-center">{extraHours}</span>
                        <button
                            type="button"
                            onClick={() => setExtraHours(extraHours + 1)}
                            className="w-10 h-10 rounded-full border border-stone-200 text-stone-600 font-bold text-lg flex items-center justify-center hover:border-zestia-red-500 hover:text-zestia-red-500 transition-colors"
                            aria-label="Increase hours"
                        >
                            +
                        </button>
                        <span className="text-sm text-stone-400">
                            {extraHours > 0 ? `+${fmt(extraHoursCents)} total` : `${fmt(meta.additionalHoursRate)}/hr`}
                        </span>
                    </div>
                </div>

                {/* Live estimate */}
                <div className="bg-stone-50 rounded-xl border border-stone-200 p-4 space-y-0">
                    <CalcRow
                        label={`Food subtotal (${safeGuests} × ${fmt(perPersonCents)}/person)`}
                        value={fmt(foodSubtotalCents)}
                    />
                    <CalcRow label={`Service fee (${meta.serviceFee}%)`} value={fmt(serviceFeeCents)} />
                    <CalcRow label={`Sales tax (${meta.salesTax}%)`} value={fmt(taxCents)} />
                    {extraHours > 0 && (
                        <CalcRow
                            label={`Extra hours (${extraHours} × ${fmt(meta.additionalHoursRate)}/hr)`}
                            value={fmt(extraHoursCents)}
                        />
                    )}
                    <CalcRow isTotal value={fmtWhole(grandTotalDollars)} label="" />

                    <p className="text-xs text-stone-400 pt-3 leading-relaxed">
                        Final pricing confirmed at booking. {fmt(meta.dateHoldDeposit)} deposit required to hold your date; credited towards your final invoice.
                    </p>
                </div>
            </div>

            {belowMinimum ? (
                /* ── Below-minimum callout ── */
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 space-y-3">
                    <p className="font-extrabold text-amber-800 text-base">
                        Your estimate is below our {fmt(meta.minimumBookingFee)} minimum
                    </p>
                    <p className="text-sm text-amber-700">
                        Food truck bookings require a minimum of {fmt(meta.minimumBookingFee)}. Try increasing your guest count or adding
                        items above, or consider our catering service which is better suited for smaller events.
                    </p>
                    <a
                        href="/catering"
                        className="inline-block mt-1 px-6 py-2.5 rounded-xl bg-amber-600 text-white text-sm font-bold hover:bg-amber-700 transition"
                    >
                        View Catering Options
                    </a>
                </div>
            ) : (
                <>
                    {/* ── Section 3: How to reach you ── */}
                    <div className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="space-y-1">
                                <FieldLabel required>Email</FieldLabel>
                                <input
                                    type="email"
                                    value={email}
                                    onChange={(e) => { setEmail(sanitizeEmail(e.target.value)); clearError("email") }}
                                    placeholder="jane@example.com"
                                    className={`${inputClass} ${fieldErrors.email ? "border-zestia-red-500" : ""}`}
                                />
                                {fieldErrors.email && <p className={errorClass}>{fieldErrors.email}</p>}
                            </div>
                            <div className="space-y-1">
                                <FieldLabel required>Phone</FieldLabel>
                                <input
                                    type="tel"
                                    value={phone}
                                    onChange={(e) => { setPhone(sanitizePhone(e.target.value)); clearError("phone") }}
                                    placeholder="(586) 313-2480"
                                    className={`${inputClass} ${fieldErrors.phone ? "border-zestia-red-500" : ""}`}
                                />
                                {fieldErrors.phone && <p className={errorClass}>{fieldErrors.phone}</p>}
                            </div>
                        </div>
                    </div>

                    {/* ── Section 4: Additional notes ── */}
                    <div className="space-y-1">
                        <FieldLabel>Additional notes</FieldLabel>
                        <textarea
                            value={notes}
                            onChange={(e) => setNotes(sanitizeText(e.target.value))}
                            placeholder="Parking instructions, dietary restrictions, special requests…"
                            rows={4}
                            className={`${inputClass} resize-none`}
                        />
                    </div>

                    {/* ── Submit ── */}
                    <div className="pt-2 space-y-3">
                        <button
                            type="submit"
                            disabled={status === "sending"}
                            className="w-full sm:w-auto px-10 py-3.5 rounded-xl bg-zestia-red-500 text-white font-bold text-base hover:bg-zestia-red-600 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed transition"
                        >
                            {status === "sending" ? "Sending…" : "Send Quote Request"}
                        </button>

                        {status === "error" && (
                            <p className="text-zestia-red-500 font-medium text-sm">
                                Something went wrong. Please try again, or call us directly.
                            </p>
                        )}
                    </div>
                </>
            )}
        </form>
    )
}
