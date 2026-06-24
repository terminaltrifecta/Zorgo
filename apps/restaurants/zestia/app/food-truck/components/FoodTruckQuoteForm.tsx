"use client"

import { useEffect, useRef, useState } from "react"
import { foodTruckInfo, foodTruckBase } from "@/lib/foodTruck"
import GoogleMapsScript from "@/app/food-truck/components/GoogleMapsScript"


// ─── Types ───────────────────────────────────────────────────────────────────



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

function padTime(value: number) {
    return value.toString().padStart(2, "0")
}

function getTodayDateString(now = new Date()) {
    const year = now.getFullYear()
    const month = padTime(now.getMonth() + 1)
    const day = padTime(now.getDate())
    return `${year}-${month}-${day}`
}

function getCurrentTimeString(now = new Date()) {
    return `${padTime(now.getHours())}:${padTime(now.getMinutes())}`
}

function combineLocalDateTime(date: string, time: string) {
    return new Date(`${date}T${time}`)
}

function isPastDate(date: string, now = new Date()) {
    return date < getTodayDateString(now)
}

function isPastDateTime(date: string, time: string, now = new Date()) {
    return combineLocalDateTime(date, time) < now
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
    "w-full rounded-xl border border-stone-200 bg-white px-4 py-3 text-base text-stone-800 placeholder:text-stone-300 focus:outline-none focus:ring-2 focus:ring-zestia-red-500 focus:border-transparent transition"

const nativePickerInputClass = "food-truck-native-picker min-w-0 h-[50px] text-left appearance-none"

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
    const initialDate = getTodayDateString()
    const initialTime = getCurrentTimeString()

    // Contact
    const [firstName, setFirstName] = useState("")
    const [lastName, setLastName] = useState("")
    const [email, setEmail] = useState("")
    const [phone, setPhone] = useState("")

    // Event details
    const [eventType, setEventType] = useState("")
    const [eventDate, setEventDate] = useState(initialDate)
    const [startTime, setStartTime] = useState(initialTime)
    const [eventLocation, setEventLocation] = useState("")

    // Menu
    const [guestsStr, setGuestsStr] = useState("50")
    const [selectedAddOns, setSelectedAddOns] = useState<Set<string>>(new Set())
    const [extraHours, setExtraHours] = useState(0)

    // Misc
    const [notes, setNotes] = useState("")
    const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
    const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle")

    // Google Places ref
    const locationInputRef = useRef<HTMLInputElement>(null)
    const isApplyingAutocompleteRef = useRef(false)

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
                const formattedAddress = place.formatted_address?.trim() ?? ""
                const placeName = place.name?.trim() ?? ""
                const normalizedPlaceName = placeName.toLowerCase()
                const normalizedAddress = formattedAddress.toLowerCase()
                const value =
                    placeName && formattedAddress && !normalizedAddress.startsWith(normalizedPlaceName)
                        ? `${placeName}, ${formattedAddress}`
                        : formattedAddress || placeName
                isApplyingAutocompleteRef.current = true
                if (locationInputRef.current) {
                    locationInputRef.current.value = value
                }
                setEventLocation(value)
                clearError("eventLocation")
                requestAnimationFrame(() => {
                    isApplyingAutocompleteRef.current = false
                })
            })
        }

        if (win.google) {
            initAutocomplete()
        } else {
            window.addEventListener("google-maps-loaded", initAutocomplete, { once: true })
        }
    }, [])

    const todayDate = getTodayDateString()
    const currentTime = getCurrentTimeString()
    const minStartTime = eventDate === todayDate ? currentTime : undefined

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

    function setFieldError(field: string, message: string) {
        setFieldErrors((prev) => ({ ...prev, [field]: message }))
    }

    function validateEventDateInput(nextDate: string, nextTime = startTime) {
        const now = new Date()

        if (!nextDate) {
            setFieldError("eventDate", "Required.")
            return false
        }

        if (isPastDate(nextDate, now)) {
            setFieldError("eventDate", "Please choose today or a future date.")
            return false
        }

        clearError("eventDate")

        if (nextTime) {
            if (isPastDateTime(nextDate, nextTime, now)) {
                setFieldError("startTime", "Please choose a time in the future.")
                return false
            }
            clearError("startTime")
        }

        return true
    }

    function validateStartTimeInput(nextTime: string, nextDate = eventDate) {
        const now = new Date()

        if (!nextTime) {
            setFieldError("startTime", "Required.")
            return false
        }

        if (!nextDate) {
            clearError("startTime")
            return true
        }

        if (isPastDate(nextDate, now)) {
            setFieldError("eventDate", "Please choose today or a future date.")
            return false
        }

        if (isPastDateTime(nextDate, nextTime, now)) {
            setFieldError("startTime", "Please choose a time in the future.")
            return false
        }

        clearError("startTime")
        return true
    }

    function validate(): boolean {
        const errors: Record<string, string> = {}
        const now = new Date()
        if (!firstName.trim()) errors.firstName = "Required."
        if (!lastName.trim()) errors.lastName = "Required."
        if (!eventType) errors.eventType = "Please select an event type."
        if (!eventDate) errors.eventDate = "Required."
        if (!startTime) errors.startTime = "Required."
        if (eventDate && isPastDate(eventDate, now)) {
            errors.eventDate = "Please choose today or a future date."
        }
        if (eventDate && startTime) {
            if (isPastDateTime(eventDate, startTime, now)) {
                errors.startTime = "Please choose a time in the future."
            }
        }
        if (!eventLocation.trim()) errors.eventLocation = "Please enter or select a location."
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
                <h2 className="text-zestia-red-500 font-extrabold text-3xl">Event Booking Form</h2>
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
                            name="firstName"
                            autoComplete="given-name"
                            autoCapitalize="words"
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
                            name="lastName"
                            autoComplete="family-name"
                            autoCapitalize="words"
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
                            min={todayDate}
                            onChange={(e) => {
                                const nextDate = e.target.value || getTodayDateString()
                                setEventDate(nextDate)
                                if (nextDate === todayDate && startTime && startTime < getCurrentTimeString()) {
                                    const nextTime = getCurrentTimeString()
                                    setStartTime(nextTime)
                                    validateStartTimeInput(nextTime, nextDate)
                                }
                                validateEventDateInput(nextDate)
                            }}
                            onInput={(e) => {
                                const nextDate = e.currentTarget.value || getTodayDateString()
                                if (!e.currentTarget.value) {
                                    setEventDate(nextDate)
                                    e.currentTarget.value = getTodayDateString()
                                    return
                                }
                                validateEventDateInput(nextDate)
                            }}
                            onBlur={(e) => {
                                const nextDate = e.currentTarget.value || getTodayDateString()
                                if (!e.currentTarget.value) {
                                    setEventDate(nextDate)
                                    e.currentTarget.value = getTodayDateString()
                                    return
                                }
                                validateEventDateInput(nextDate)
                            }}
                            className={`${inputClass} ${nativePickerInputClass} ${fieldErrors.eventDate ? "border-zestia-red-500" : ""}`}
                        />
                        {fieldErrors.eventDate && <p className={errorClass}>{fieldErrors.eventDate}</p>}
                    </div>
                    <div className="space-y-1">
                        <FieldLabel required>Start time</FieldLabel>
                        <input
                            type="time"
                            value={startTime}
                            min={minStartTime}
                            onChange={(e) => {
                                const nextTime = e.target.value || getCurrentTimeString()
                                setStartTime(nextTime)
                                validateStartTimeInput(nextTime)
                            }}
                            onInput={(e) => {
                                const nextTime = e.currentTarget.value || getCurrentTimeString()
                                if (!e.currentTarget.value) {
                                    setStartTime(nextTime)
                                    e.currentTarget.value = getCurrentTimeString()
                                    return
                                }
                                validateStartTimeInput(nextTime)
                            }}
                            onBlur={(e) => {
                                const nextTime = e.currentTarget.value || getCurrentTimeString()
                                if (!e.currentTarget.value) {
                                    setStartTime(nextTime)
                                    e.currentTarget.value = getCurrentTimeString()
                                    return
                                }
                                validateStartTimeInput(nextTime)
                            }}
                            className={`${inputClass} ${nativePickerInputClass} ${fieldErrors.startTime ? "border-zestia-red-500" : ""}`}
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
                        name="street-address"
                        autoComplete="street-address"
                        autoCapitalize="words"
                        value={eventLocation}
                        onChange={(e) => {
                            const nextValue = isApplyingAutocompleteRef.current
                                ? (locationInputRef.current?.value ?? e.target.value)
                                : e.target.value
                            setEventLocation(nextValue)
                            clearError("eventLocation")
                        }}
                        placeholder="Search for a venue or enter an address…"
                        className={`${inputClass} ${fieldErrors.eventLocation ? "border-zestia-red-500" : ""}`}
                    />
                    {fieldErrors.eventLocation && <p className={errorClass}>{fieldErrors.eventLocation}</p>}
                </div>
            </div>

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
                            -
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
                                    name="email"
                                    autoComplete="email"
                                    inputMode="email"
                                    autoCapitalize="off"
                                    autoCorrect="off"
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
                                    name="phone"
                                    autoComplete="tel"
                                    inputMode="tel"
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



function useGooglePlacesAutocomplete({
    locationInputRef,
    isApplyingAutocompleteRef,
    setEventLocation,
    clearError
}: {
    locationInputRef: React.RefObject<HTMLInputElement | null>,
    isApplyingAutocompleteRef: React.RefObject<boolean>,
    setEventLocation: (location: string) => void,
    clearError: (field: string) => void
}) {
    useEffect(() => {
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
                const formattedAddress = place.formatted_address?.trim() ?? ""
                const placeName = place.name?.trim() ?? ""
                const normalizedPlaceName = placeName.toLowerCase()
                const normalizedAddress = formattedAddress.toLowerCase()
                const value =
                    placeName && formattedAddress && !normalizedAddress.startsWith(normalizedPlaceName)
                        ? `${placeName}, ${formattedAddress}`
                        : formattedAddress || placeName
                isApplyingAutocompleteRef.current = true
                if (locationInputRef.current) {
                    locationInputRef.current.value = value
                }
                setEventLocation(value)
                clearError("eventLocation")
                requestAnimationFrame(() => {
                    isApplyingAutocompleteRef.current = false
                })
            })
        }

        if (win.google) {
            initAutocomplete()
        } else {
            window.addEventListener("google-maps-loaded", initAutocomplete, { once: true })
        }
    }, [])
    return (
        <GoogleMapsScript />
    )


}

export function DynamicForm({
    showName = true,
    showPhone = true,
    showEmail = true,
    showEventType = true,
    showDateTime = true,
    showLocation = true,
    showGuestQuantity = true,
    showComments = true,
}: {
    showName: boolean;
    showPhone: boolean;
    showEmail: boolean;
    showEventType: boolean;
    showDateTime: boolean;
    showLocation: boolean;
    showGuestQuantity: boolean;
    showComments: boolean;
}) {
    // initialize
    const initialDate = getTodayDateString()
    const initialTime = getCurrentTimeString()

    // local state
    const [firstName, setFirstName] = useState("")
    const [lastName, setLastName] = useState("")
    const [eventType, setEventType] = useState("")
    const [eventDate, setEventDate] = useState(initialDate)
    const [startTime, setStartTime] = useState(initialTime)
    const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
    const [notes, setNotes] = useState("")
    const [eventLocation, setEventLocation] = useState("")

    // google maps stuff
    const locationInputRef = useRef<HTMLInputElement>(null)
    const isApplyingAutocompleteRef = useRef(false)

    useGooglePlacesAutocomplete({
        locationInputRef,
        isApplyingAutocompleteRef,
        setEventLocation,
        clearError
    })

    function sanitizeText(raw: string): string {
        return raw.replace(/<[^>]*>/g, "").trimStart()
    }

    const [email, setEmail] = useState("")
    const [phone, setPhone] = useState("")
    const [guestStr, setGuestStr] = useState("50")

    const availableEventTypes = [
        "Catering option 1",
        "Catering option 2",
        "Other",
    ]

    function clearError(field: string) {
        setFieldErrors((prev) => {
            const next = { ...prev }
            delete next[field]
            return next
        })
    }

    return (
        <form className="bg-white flex flex-col p-2">
            {showName && (
                <NameField
                    firstName={firstName}
                    lastName={lastName}
                    setFirstName={setFirstName}
                    setLastName={setLastName}
                    fieldErrors={fieldErrors}
                    clearError={clearError}
                />

            )}
            {showPhone && (
                <PhoneField
                    phone={phone}
                    setPhone={setPhone}
                    fieldErrors={fieldErrors}
                    clearError={clearError}
                />
            )}

            {showEmail && (
                <EmailField
                    email={email}
                    setEmail={setEmail}
                    clearError={clearError}
                    fieldErrors={fieldErrors}
                />
            )}
            {showDateTime && (
                <DateTimeField
                    eventDate={eventDate}
                    setEventDate={setEventDate}
                    todayDate={initialDate}
                    startTime={startTime}
                    setStartTime={setStartTime}
                    validateEventDateInput={() => true}
                    validateStartTimeInput={() => true}
                    fieldErrors={fieldErrors}
                    minStartTime={initialTime}
                />
            )}
            {showEventType && (
                <EventTypeField
                    activeEventType={eventType}
                    setEventType={setEventType}
                    clearError={clearError}
                    fieldErrors={fieldErrors}
                    availableEventTypes={availableEventTypes}
                />
            )}
            {showLocation && (
                <LocationField
                    locationInputRef={locationInputRef}
                    isApplyingAutocompleteRef={isApplyingAutocompleteRef}
                    eventLocation={eventLocation}
                    setEventLocation={setEventLocation}
                    clearError={clearError}
                    fieldErrors={fieldErrors}
                />
            )}
            {showGuestQuantity && (
                <GuestQuantityField
                    guestStr={guestStr}
                    setGuestStr={setGuestStr}
                />
            )}
            {showComments && (
                <Comments
                    notes={notes}
                    setNotes={setNotes}
                    sanitizeText={sanitizeText}
                />
            )}
        </form>
    )

}

function NameField({
    firstName,
    lastName,
    setFirstName,
    setLastName,
    clearError,
    fieldErrors
}: {
    firstName: string;
    lastName: string;
    setFirstName: (firstName: string) => void;
    setLastName: (lastName: string) => void;
    clearError: (field: string) => void;
    fieldErrors: Record<string, string>;
}) {
    return (
        <div className="flex flex-col md:flex-row gap-4 w-full">
            <div className="flex-1">
                <FieldLabel required>First name</FieldLabel>
                <input
                    type="text"
                    name="firstName"
                    autoComplete="given-name"
                    autoCapitalize="words"
                    value={firstName}
                    onChange={(e) => { setFirstName(sanitizeText(e.target.value)); clearError("firstName") }}
                    placeholder="Yiannis"
                    className={`${inputClass} ${fieldErrors.firstName ? "border-zestia-red-500" : ""}`}
                />
                {fieldErrors.firstName && <p className={errorClass}>{fieldErrors.firstName}</p>}
            </div>
            <div className="flex-1">
                <FieldLabel required>Last name</FieldLabel>
                <input
                    type="text"
                    name="lastName"
                    autoComplete="family-name"
                    autoCapitalize="words"
                    value={lastName}
                    onChange={(e) => { setLastName(sanitizeText(e.target.value)); clearError("lastName") }}
                    placeholder="Papadopoulos"
                    className={`${inputClass} ${fieldErrors.lastName ? "border-zestia-red-500" : ""}`}
                />
                {fieldErrors.lastName && <p className={errorClass}>{fieldErrors.lastName}</p>}
            </div>
        </div>
    )
}

function PhoneField({ phone, setPhone, clearError, fieldErrors }: { phone: string; setPhone: (phone: string) => void; clearError: (field: string) => void; fieldErrors: Record<string, string> }) {
    return (
        <div className="flex-1">
            <FieldLabel required>Phone</FieldLabel>
            <input
                type="tel"
                name="phone"
                autoComplete="tel"
                inputMode="tel"
                value={phone}
                onChange={(e) => { setPhone(sanitizePhone(e.target.value)); clearError("phone") }}
                placeholder="(586) 313-2480"
                className={`${inputClass} ${fieldErrors.phone ? "border-zestia-red-500" : ""}`}
            />
            {fieldErrors.phone && <p className={errorClass}>{fieldErrors.phone}</p>}
        </div>

    )
}

function EmailField({ email, setEmail, clearError, fieldErrors }: { email: string; setEmail: (email: string) => void; clearError: (field: string) => void; fieldErrors: Record<string, string> }) {
    return (
        <div className="flex-1">
            <FieldLabel required>Email</FieldLabel>
            <input
                type="email"
                name="email"
                autoComplete="email"
                inputMode="email"
                autoCapitalize="off"
                autoCorrect="off"
                value={email}
                onChange={(e) => { setEmail(sanitizeEmail(e.target.value)); clearError("email") }}
                placeholder="jane@example.com"
                className={`${inputClass} ${fieldErrors.email ? "border-zestia-red-500" : ""}`}
            />
            {fieldErrors.email && <p className={errorClass}>{fieldErrors.email}</p>}
        </div>

    )
}

function DateTimeField({ eventDate,
    setEventDate,
    todayDate,
    startTime,
    setStartTime,
    validateEventDateInput,
    validateStartTimeInput,
    fieldErrors,
    minStartTime,
}: {
    eventDate: string,
    setEventDate: (eventDate: string) => void,
    todayDate: string,
    startTime: string,
    setStartTime: (startTime: string) => void,
    validateEventDateInput: (eventDate: string) => void,
    validateStartTimeInput: (startTime: string, nextDate: string) => void,
    fieldErrors: Record<string, string>,
    minStartTime: string
}) {
    return (
        <div className="flex flex-col md:flex-row">
            <div className="flex-1">
                <FieldLabel required>Event date</FieldLabel>
                <input
                    type="date"
                    value={eventDate}
                    min={todayDate}
                    onChange={(e) => {
                        const nextDate = e.target.value || getTodayDateString()
                        setEventDate(nextDate)
                        if (nextDate === todayDate && startTime && startTime < getCurrentTimeString()) {
                            const nextTime = getCurrentTimeString()
                            setStartTime(nextTime)
                            validateStartTimeInput(nextTime, nextDate)
                        }
                        validateEventDateInput(nextDate)
                    }}
                    onInput={(e) => {
                        const nextDate = e.currentTarget.value || getTodayDateString()
                        if (!e.currentTarget.value) {
                            setEventDate(nextDate)
                            e.currentTarget.value = getTodayDateString()
                            return
                        }
                        validateEventDateInput(nextDate)
                    }}
                    onBlur={(e) => {
                        const nextDate = e.currentTarget.value || getTodayDateString()
                        if (!e.currentTarget.value) {
                            setEventDate(nextDate)
                            e.currentTarget.value = getTodayDateString()
                            return
                        }
                        validateEventDateInput(nextDate)
                    }}
                    className={`${inputClass} ${nativePickerInputClass} ${fieldErrors.eventDate ? "border-zestia-red-500" : ""}`}
                />
                {fieldErrors.eventDate && <p className={errorClass}>{fieldErrors.eventDate}</p>}
            </div>
            <div className="flex-1">
                <FieldLabel required>Start time</FieldLabel>
                <input
                    type="time"
                    value={startTime}
                    min={minStartTime}
                    onChange={(e) => {
                        const nextTime = e.target.value || getCurrentTimeString()
                        setStartTime(nextTime)
                        validateStartTimeInput(nextTime, eventDate)
                    }}
                    onInput={(e) => {
                        const nextTime = e.currentTarget.value || getCurrentTimeString()
                        if (!e.currentTarget.value) {
                            setStartTime(nextTime)
                            e.currentTarget.value = getCurrentTimeString()
                            return
                        }
                        validateStartTimeInput(nextTime, eventDate)
                    }}
                    onBlur={(e) => {
                        const nextTime = e.currentTarget.value || getCurrentTimeString()
                        if (!e.currentTarget.value) {
                            setStartTime(nextTime)
                            e.currentTarget.value = getCurrentTimeString()
                            return
                        }
                        validateStartTimeInput(nextTime, eventDate)
                    }}
                    className={`${inputClass} ${nativePickerInputClass} ${fieldErrors.startTime ? "border-zestia-red-500" : ""}`}
                />
                {fieldErrors.startTime && <p className={errorClass}>{fieldErrors.startTime}</p>}
            </div>
        </div>

    )
}

function EventTypeField({
    activeEventType,
    setEventType,
    clearError,
    fieldErrors,
    availableEventTypes,
}: {
    activeEventType: string;
    setEventType: (eventType: string) => void;
    clearError: (field: string) => void;
    fieldErrors: Record<string, string>;
    availableEventTypes: string[];
}) {
    return (
        <div className="flex-1">
            <FieldLabel required>Event type</FieldLabel>
            <select
                value={activeEventType}
                onChange={(e) => { setEventType(e.target.value); clearError("eventType") }}
                className={`${inputClass} ${fieldErrors.eventType ? "border-zestia-red-500" : ""}`}
            >
                <option value="">Select an event type</option>
                {availableEventTypes.map((t) => (
                    <option key={t} value={t}>{t}</option>
                ))}
            </select>
            {fieldErrors.eventType && <p className={errorClass}>{fieldErrors.eventType}</p>}
        </div>
    )
}

function LocationField({
    eventLocation,
    setEventLocation,
    fieldErrors,
    clearError,
    locationInputRef,
    isApplyingAutocompleteRef
}: {
    eventLocation: string;
    setEventLocation: (location: string) => void;
    fieldErrors: Record<string, string>;
    clearError: (field: string) => void;
    locationInputRef: React.RefObject<HTMLInputElement | null>;
    isApplyingAutocompleteRef: React.RefObject<boolean>;
}) {

    return (
        <div className="flex-1">
            <FieldLabel required>Event location</FieldLabel>
            <input
                ref={locationInputRef}
                type="text"
                name="street-address"
                autoComplete="street-address"
                autoCapitalize="words"
                value={eventLocation}
                onChange={(e) => {
                    const nextValue = isApplyingAutocompleteRef.current
                        ? (locationInputRef.current?.value ?? e.target.value)
                        : e.target.value
                    setEventLocation(nextValue)
                    clearError("eventLocation")
                }}
                placeholder="Search for a venue or enter an address…"
                className={`${inputClass} ${fieldErrors.eventLocation ? "border-zestia-red-500" : ""}`}
            />
            {fieldErrors.eventLocation && <p className={errorClass}>{fieldErrors.eventLocation}</p>}
        </div>
    )
}

function GuestQuantityField({ guestStr, setGuestStr }: { guestStr: string; setGuestStr: (guestStr: string) => void }) {
    return (
        <div className="flex-1">
            <FieldLabel required>Number of guests</FieldLabel>
            <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={guestStr}
                onChange={(e) => setGuestStr(e.target.value.replace(/[^0-9]/g, ""))}
                className={inputClass}
            />
        </div>
    )
}

function Comments({ notes, setNotes, sanitizeText }: { notes: string, setNotes: (notes: string) => void, sanitizeText: (text: string) => string }) {
    return (
        <div className="flex-1">
            <FieldLabel>Additional notes</FieldLabel>
            <textarea
                value={notes}
                onChange={(e) => setNotes(sanitizeText(e.target.value))}
                placeholder="Parking instructions, dietary restrictions, special requests…"
                rows={4}
                className={`${inputClass} resize-none`}
            />
        </div>
    )
}