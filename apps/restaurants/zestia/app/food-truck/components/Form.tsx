"use client"

import { useEffect, useRef, useState } from "react"
import { foodTruckInfo, foodTruckBase } from "@/lib/foodTruck"
import GoogleMapsScript from "@/app/food-truck/components/GoogleMapsScript"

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

const inputClass =
    "w-full rounded-xl border border-stone-200 bg-white px-4 py-3 text-base text-stone-800 placeholder:text-stone-300 focus:outline-none focus:ring-2 focus:ring-zestia-red-500 focus:border-transparent transition"

const nativePickerInputClass = "food-truck-native-picker min-w-0 h-[50px] text-left appearance-none"

const errorClass = "text-xs text-zestia-red-500 mt-1 font-medium"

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

interface DynamicFormProps {
    showName: boolean;
    showPhone: boolean;
    showEmail: boolean;
    showEventType: boolean;
    showDateTime: boolean;
    showLocation: boolean;
    showGuestQuantity: boolean;
    showComments: boolean;
    onSubmit: (values: DynamicFormValues) => Promise<void> | void;
    submitLabel?: string;
}

export interface DynamicFormValues {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    eventType: string;
    eventDate: string;
    startTime: string;
    eventLocation: string;
    guestCount: number;
    notes: string;
}

export default function DynamicForm({
    showName,
    showPhone,
    showEmail,
    showEventType,
    showDateTime,
    showLocation,
    showGuestQuantity,
    showComments,
    onSubmit,
    submitLabel = "Submit"
}: DynamicFormProps) {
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

    const [email, setEmail] = useState("")
    const [phone, setPhone] = useState("")
    const [guestStr, setGuestStr] = useState("50")
    const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle")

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

    function buildValues(): DynamicFormValues {
        return {
            firstName: firstName.trim(),
            lastName: lastName.trim(),
            email: email.trim(),
            phone: phone.trim(),
            eventType,
            eventDate,
            startTime,
            eventLocation: eventLocation.trim(),
            guestCount: parseInt(guestStr, 10) || 0,
            notes: notes.trim(),
        }
    }

    function validate(): boolean {
        const errors: Record<string, string> = {}

        if (showName && !firstName.trim()) errors.firstName = "Required."
        if (showName && !lastName.trim()) errors.lastName = "Required."
        if (showEmail && !email.trim()) errors.email = "Required."
        if (showPhone && !phone.trim()) errors.phone = "Required."
        if (showEventType && !eventType) errors.eventType = "Required."
        if (showDateTime && !eventDate) errors.eventDate = "Required."
        if (showDateTime && !startTime) errors.startTime = "Required."
        if (showLocation && !eventLocation.trim()) errors.eventLocation = "Required."
        if (showGuestQuantity && !guestStr.trim()) errors.guestStr = "Required."

        setFieldErrors(errors)
        return Object.keys(errors).length === 0
    }

    async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault()
        if (!validate()) return

        setStatus("sending")
        try {
            await onSubmit(buildValues())
            setStatus("sent")
        } catch {
            setStatus("error")
        }
    }

    return (
        <form onSubmit={handleSubmit} className="bg-white flex flex-col p-2 gap-4">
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
                    minEventDate={initialDate}
                    startTime={startTime}
                    setStartTime={setStartTime}
                    validateEventDateInput={() => true}
                    validateStartTimeInput={() => true}
                    fieldErrors={fieldErrors}
                    minStartTime={initialTime}
                    maxStartTime="23:59"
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
                />
            )}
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
                    {status === "sending" ? "Sending..." : submitLabel}
                </button>
                {status === "sent" && (
                    <p className="text-green-600 font-medium mt-2">
                        Submitted successfully.
                    </p>
                )}
                {status === "error" && (
                    <p className="text-zestia-red-500 font-medium mt-2">
                        Something went wrong. Please try again.
                    </p>
                )}
            </div>
        </form>
    )

}


function FieldLabel({ children, required }: { children: React.ReactNode; required?: boolean }) {
    return (
        <label className="text-sm font-semibold text-stone-500 uppercase tracking-widest">
            {children}
            {required && <span className="text-zestia-red-500 ml-1">*</span>}
        </label>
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
    function sanitizeName(raw: string): string {
        return raw.replace(/<[^>]*>/g, "").trimStart().slice(0, 255)
    }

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
                    maxLength={255}
                    onChange={(e) => { setFirstName(sanitizeName(e.target.value)); clearError("firstName") }}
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
                    maxLength={255}
                    onChange={(e) => { setLastName(sanitizeName(e.target.value)); clearError("lastName") }}
                    placeholder="Papadopoulos"
                    className={`${inputClass} ${fieldErrors.lastName ? "border-zestia-red-500" : ""}`}
                />
                {fieldErrors.lastName && <p className={errorClass}>{fieldErrors.lastName}</p>}
            </div>
        </div>
    )
}

function PhoneField({ phone, setPhone, clearError, fieldErrors }: { phone: string; setPhone: (phone: string) => void; clearError: (field: string) => void; fieldErrors: Record<string, string> }) {
    function sanitizePhone(raw: string): string {
        const digits = raw.replace(/\D/g, "")
        if (digits.length <= 3) return digits
        if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`
        if (digits.length <= 10) return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`
        return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6, 10)}`
    }

    return (
        <div className="flex-1">
            <FieldLabel required>Phone</FieldLabel>
            <input
                type="tel"
                name="phone"
                autoComplete="tel"
                inputMode="tel"
                value={phone}
                maxLength={255}
                onChange={(e) => { setPhone(sanitizePhone(e.target.value)); clearError("phone") }}
                placeholder="(586) 313-2480"
                className={`${inputClass} ${fieldErrors.phone ? "border-zestia-red-500" : ""}`}
            />
            {fieldErrors.phone && <p className={errorClass}>{fieldErrors.phone}</p>}
        </div>

    )
}

function EmailField({ email, setEmail, clearError, fieldErrors }: { email: string; setEmail: (email: string) => void; clearError: (field: string) => void; fieldErrors: Record<string, string> }) {
    const emailPattern = "^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$"

    function sanitizeEmail(raw: string): string {
        return raw.toLowerCase().trim().replace(/[^a-z0-9@._+\-]/g, "").slice(0, 255)
    }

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
                maxLength={255}
                pattern={emailPattern}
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
    minEventDate,
    startTime,
    setStartTime,
    validateEventDateInput,
    validateStartTimeInput,
    fieldErrors,
    minStartTime,
    maxStartTime,
}: {
    eventDate: string,
    setEventDate: (eventDate: string) => void,
    todayDate: string,
    minEventDate: string,
    startTime: string,
    setStartTime: (startTime: string) => void,
    validateEventDateInput: (eventDate: string) => void,
    validateStartTimeInput: (startTime: string, nextDate: string) => void,
    fieldErrors: Record<string, string>,
    minStartTime: string,
    maxStartTime: string
}) {
    return (
        <div className="flex flex-col md:flex-row">
            <div className="flex-1">
                <FieldLabel required>Event date</FieldLabel>
                <input
                    type="date"
                    value={eventDate}
                    min={minEventDate}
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
                    max={maxStartTime}
                    onChange={(e) => {
                        const nextTime = e.target.value || minStartTime
                        setStartTime(nextTime)
                        validateStartTimeInput(nextTime, eventDate)
                    }}
                    onInput={(e) => {
                        const nextTime = e.currentTarget.value || minStartTime
                        if (!e.currentTarget.value) {
                            setStartTime(nextTime)
                            e.currentTarget.value = minStartTime
                            return
                        }
                        validateStartTimeInput(nextTime, eventDate)
                    }}
                    onBlur={(e) => {
                        const nextTime = e.currentTarget.value || minStartTime
                        if (!e.currentTarget.value) {
                            setStartTime(nextTime)
                            e.currentTarget.value = minStartTime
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
    function sanitizeLocation(raw: string): string {
        return raw.replace(/<[^>]*>/g, "").trimStart().slice(0, 255)
    }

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
                maxLength={255}
                onChange={(e) => {
                    const nextValue = isApplyingAutocompleteRef.current
                        ? (locationInputRef.current?.value ?? e.target.value)
                        : e.target.value
                    setEventLocation(sanitizeLocation(nextValue))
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
    function sanitizeGuestCount(raw: string): string {
        return raw.replace(/[^0-9]/g, "").slice(0, 255)
    }

    return (
        <div className="flex-1">
            <FieldLabel required>Number of guests</FieldLabel>
            <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={guestStr}
                maxLength={255}
                onChange={(e) => setGuestStr(sanitizeGuestCount(e.target.value))}
                className={inputClass}
            />
        </div>
    )
}

function Comments({ notes, setNotes }: { notes: string, setNotes: (notes: string) => void }) {
    function sanitizeComment(raw: string): string {
        return raw.replace(/<[^>]*>/g, "").trimStart().slice(0, 255)
    }

    return (
        <div className="flex-1">
            <FieldLabel>Additional notes</FieldLabel>
            <textarea
                value={notes}
                maxLength={255}
                onChange={(e) => setNotes(sanitizeComment(e.target.value))}
                placeholder="Parking instructions, dietary restrictions, special requests…"
                rows={4}
                className={`${inputClass} resize-none`}
            />
        </div>
    )
}