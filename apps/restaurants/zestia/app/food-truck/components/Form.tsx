"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react"
import GoogleMapsScript from "@/app/food-truck/components/GoogleMapsScript"
import type { MenuItem } from "@zorgo-website-core"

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

function fmt(cents: number) {
    return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" })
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
    clearError: (field: DynamicFormFieldName) => void
}) {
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
    }, [clearError, isApplyingAutocompleteRef, locationInputRef, setEventLocation])
}


// all possible form fields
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
    selectedItemIds: number[];
    additionalHours: number;
    notes: string;
}

// submitted values will be a subset of all possible values
export type DynamicFormSubmitValues = Partial<DynamicFormValues>

// default initialized values
const defaultDynamicFormValues: DynamicFormValues = {
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    eventType: "",
    eventDate: getTodayDateString(),
    startTime: getCurrentTimeString(),
    eventLocation: "",
    guestCount: 50,
    selectedItemIds: [],
    additionalHours: 0,
    notes: "",
}

// names of each field
export type DynamicFormFieldName = keyof DynamicFormValues

// how the field should behave
export type DynamicFormFieldConfig<K extends DynamicFormFieldName = DynamicFormFieldName> = {
    name: K;
    required?: boolean;
    validate?: (value: DynamicFormValues[K], values: DynamicFormValues) => string | null;
}

// parent container api for children to interact with
export type DynamicFormContextValue = {
    values: DynamicFormValues;
    fieldErrors: Partial<Record<DynamicFormFieldName, string>>;
    status: "idle" | "sending" | "sent" | "error";
    submitLabel: string;
    setValue: <K extends DynamicFormFieldName>(field: K, value: DynamicFormValues[K]) => void;
    clearError: (field: DynamicFormFieldName) => void;
    registerField: (field: DynamicFormFieldConfig) => () => void;
}

const DynamicFormContext = createContext<DynamicFormContextValue | null>(null)

// hook to access the form api
export function useDynamicForm() {
    const context = useContext(DynamicFormContext)
    if (!context) {
        throw new Error("Dynamic form fields must be rendered inside DynamicFormShell.")
    }
    return context
}

// parent container children are placed in
export default function DynamicFormShell({
    children,
    onSubmit,
    submitLabel = "Submit",
    initialValues,
}: {
    children: React.ReactNode;
    onSubmit: (values: DynamicFormSubmitValues) => void | Promise<void>;
    submitLabel?: string;
    initialValues?: Partial<DynamicFormValues>;
}) {
    const [values, setValues] = useState<DynamicFormValues>({
        ...defaultDynamicFormValues,
        ...initialValues,
    })
    const [fieldErrors, setFieldErrors] = useState<Partial<Record<DynamicFormFieldName, string>>>({})
    const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle")
    const fieldRegistry = useRef(new Map<DynamicFormFieldName, DynamicFormFieldConfig>())


    // internal helper for clearing a field error
    const clearError = useCallback((field: DynamicFormFieldName) => {
        setFieldErrors((prev) => {
            const next = { ...prev }
            delete next[field]
            return next
        })
    }, [])


    // bring component value to the shell
    const setValue = useCallback(<K extends DynamicFormFieldName>(field: K, value: DynamicFormValues[K]) => {
        setValues((prev) => ({ ...prev, [field]: value }))
    }, [])

    // tell the shell that a field is being used; ensure it gets validated and whatnot
    const registerField = useCallback((field: DynamicFormFieldConfig) => {
        fieldRegistry.current.set(field.name, field)

        return () => {
            fieldRegistry.current.delete(field.name)
            clearError(field.name)
        }
    }, [clearError])

    // context of form api for children
    const contextValue = useMemo<DynamicFormContextValue>(() => ({
        values,
        fieldErrors,
        status,
        submitLabel,
        setValue,
        clearError,
        registerField,
    }), [values, fieldErrors, status, submitLabel, setValue, clearError, registerField])

    function normalizeFieldValue(value: DynamicFormValues[DynamicFormFieldName]) {
        return typeof value === "string" ? value.trim() : value
    }

    const buildValues = useCallback((): DynamicFormSubmitValues => {
        const submittedValues: DynamicFormSubmitValues = {}

        fieldRegistry.current.forEach((_field, fieldName) => {
            submittedValues[fieldName] = normalizeFieldValue(values[fieldName]) as never
        })

        return submittedValues
    }, [values])


    // validate required fields
    const validate = useCallback((): boolean => {
        const errors: Partial<Record<DynamicFormFieldName, string>> = {}

        fieldRegistry.current.forEach((field, fieldName) => {
            const value = normalizeFieldValue(values[fieldName])
            const stringValue = typeof value === "string" ? value.trim() : String(value ?? "")

            if (field.required && !stringValue) {
                errors[fieldName] = "Required."
                return
            }

            const customError = field.validate?.(value as never, values)
            if (customError) {
                errors[fieldName] = customError
            }
        })

        setFieldErrors(errors)
        return Object.keys(errors).length === 0
    }, [values])

    // tell implmentor that form is being submitted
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
        <form onSubmit={handleSubmit} className="bg-primary border bg-white border-stone-200 rounded-xl p-6 flex flex-col gap-6">
            <DynamicFormContext.Provider value={contextValue}>
                {children}
            </DynamicFormContext.Provider>
        </form>
    )

}

export function SubmitButton({ children }: { children?: React.ReactNode }) {
    const { status, submitLabel } = useDynamicForm()

    return (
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
                {status === "sending" ? "Sending..." : children ?? submitLabel}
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
    )
}

export function Header({ title, subtitle }: { title: string; subtitle: string }) {
    return (
        <div className="flex-1">
            <h1>
                {title}
            </h1>
            <p>
                {subtitle}
            </p>
        </div>
    )
}

export function SectionLabel({ label, badge }: { label: string; badge?: string }) {
    return (
        <div className="flex-1">
            <h2>
                {label}
                {badge && <span className="ml-2">{badge}</span>}
            </h2>
        </div>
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

export function NameFields() {
    const { values, setValue, clearError, fieldErrors, registerField } = useDynamicForm()

    useEffect(() => {
        const unregisterFirstName = registerField({ name: "firstName", required: true })
        const unregisterLastName = registerField({ name: "lastName", required: true })

        return () => {
            unregisterFirstName()
            unregisterLastName()
        }
    }, [registerField])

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
                    value={values.firstName}
                    maxLength={255}
                    onChange={(e) => { setValue("firstName", sanitizeName(e.target.value)); clearError("firstName") }}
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
                    value={values.lastName}
                    maxLength={255}
                    onChange={(e) => { setValue("lastName", sanitizeName(e.target.value)); clearError("lastName") }}
                    placeholder="Papadopoulos"
                    className={`${inputClass} ${fieldErrors.lastName ? "border-zestia-red-500" : ""}`}
                />
                {fieldErrors.lastName && <p className={errorClass}>{fieldErrors.lastName}</p>}
            </div>
        </div>
    )
}

export const NameField = NameFields

function validatePhone(phone: string) {
    return phone.replace(/\D/g, "").length >= 10
}

export function PhoneField() {
    const { values, setValue, clearError, fieldErrors, registerField } = useDynamicForm()

    useEffect(() => {
        return registerField({
            name: "phone",
            required: true,
            validate: (value) => validatePhone(String(value)) ? null : "Please enter a valid 10-digit phone number.",
        })
    }, [registerField])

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
                value={values.phone}
                maxLength={255}
                onChange={(e) => { setValue("phone", sanitizePhone(e.target.value)); clearError("phone") }}
                placeholder="(586) 313-2480"
                className={`${inputClass} ${fieldErrors.phone ? "border-zestia-red-500" : ""}`}
            />
            {fieldErrors.phone && <p className={errorClass}>{fieldErrors.phone}</p>}
        </div>

    )
}

function validateEmail(email: string) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

export function EmailField() {
    const { values, setValue, clearError, fieldErrors, registerField } = useDynamicForm()
    const emailPattern = "^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$"

    useEffect(() => {
        return registerField({
            name: "email",
            required: true,
            validate: (value) => validateEmail(String(value)) ? null : "Please enter a valid email address.",
        })
    }, [registerField])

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
                value={values.email}
                maxLength={255}
                pattern={emailPattern}
                onChange={(e) => { setValue("email", sanitizeEmail(e.target.value)); clearError("email") }}
                placeholder="jane@example.com"
                className={`${inputClass} ${fieldErrors.email ? "border-zestia-red-500" : ""}`}
            />
            {fieldErrors.email && <p className={errorClass}>{fieldErrors.email}</p>}
        </div>

    )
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

export function DateTimeField() {
    const { values, setValue, clearError, fieldErrors, registerField } = useDynamicForm()
    const todayDate = getTodayDateString()
    const currentTime = getCurrentTimeString()
    const minStartTime = values.eventDate === todayDate ? currentTime : undefined

    const validateEventDateInput = useCallback((nextDate: string, nextTime: string) => {
        const now = new Date()

        if (!nextDate) return "Required."
        if (isPastDate(nextDate, now)) return "Please choose today or a future date."
        if (nextTime && isPastDateTime(nextDate, nextTime, now)) return "Please choose a time in the future."

        return null
    }, [])

    const validateStartTimeInput = useCallback((nextTime: string, nextDate: string) => {
        const now = new Date()

        if (!nextTime) return "Required."
        if (!nextDate) return null
        if (isPastDate(nextDate, now)) return null
        if (isPastDateTime(nextDate, nextTime, now)) return "Please choose a time in the future."

        return null
    }, [])

    useEffect(() => {
        const unregisterEventDate = registerField({
            name: "eventDate",
            required: true,
            validate: (value, allValues) => validateEventDateInput(String(value), allValues.startTime),
        })
        const unregisterStartTime = registerField({
            name: "startTime",
            required: true,
            validate: (value, allValues) => validateStartTimeInput(String(value), allValues.eventDate),
        })

        return () => {
            unregisterEventDate()
            unregisterStartTime()
        }
    }, [registerField, validateEventDateInput, validateStartTimeInput])

    return (
        <div className="flex flex-col md:flex-row gap-6">
            <div className="flex-1">
                <FieldLabel required>Event date</FieldLabel>
                <input
                    type="date"
                    value={values.eventDate}
                    min={todayDate}
                    onChange={(e) => {
                        const nextDate = e.target.value || getTodayDateString()
                        setValue("eventDate", nextDate)
                        if (nextDate === todayDate && values.startTime && values.startTime < getCurrentTimeString()) {
                            const nextTime = getCurrentTimeString()
                            setValue("startTime", nextTime)
                        }
                        clearError("eventDate")
                        clearError("startTime")
                    }}
                    onInput={(e) => {
                        const nextDate = e.currentTarget.value || getTodayDateString()
                        if (!e.currentTarget.value) {
                            setValue("eventDate", nextDate)
                            e.currentTarget.value = getTodayDateString()
                            return
                        }
                        clearError("eventDate")
                    }}
                    onBlur={(e) => {
                        const nextDate = e.currentTarget.value || getTodayDateString()
                        if (!e.currentTarget.value) {
                            setValue("eventDate", nextDate)
                            e.currentTarget.value = getTodayDateString()
                            return
                        }
                        clearError("eventDate")
                    }}
                    className={`${inputClass} ${nativePickerInputClass} ${fieldErrors.eventDate ? "border-zestia-red-500" : ""}`}
                />
                {fieldErrors.eventDate && <p className={errorClass}>{fieldErrors.eventDate}</p>}
            </div>
            <div className="flex-1">
                <FieldLabel required>Start time</FieldLabel>
                <input
                    type="time"
                    value={values.startTime}
                    min={minStartTime}
                    max="23:59"
                    onChange={(e) => {
                        const nextTime = e.target.value || minStartTime || getCurrentTimeString()
                        setValue("startTime", nextTime)
                        clearError("startTime")
                    }}
                    onInput={(e) => {
                        const nextTime = e.currentTarget.value || minStartTime || getCurrentTimeString()
                        if (!e.currentTarget.value) {
                            setValue("startTime", nextTime)
                            e.currentTarget.value = nextTime
                            return
                        }
                        clearError("startTime")
                    }}
                    onBlur={(e) => {
                        const nextTime = e.currentTarget.value || minStartTime || getCurrentTimeString()
                        if (!e.currentTarget.value) {
                            setValue("startTime", nextTime)
                            e.currentTarget.value = nextTime
                            return
                        }
                        clearError("startTime")
                    }}
                    className={`${inputClass} ${nativePickerInputClass} ${fieldErrors.startTime ? "border-zestia-red-500" : ""}`}
                />
                {fieldErrors.startTime && <p className={errorClass}>{fieldErrors.startTime}</p>}
            </div>
        </div>

    )
}

export function EventTypeField({
    availableEventTypes = [
        "Catering option 1",
        "Catering option 2",
        "Other",
    ],
}: {
    availableEventTypes?: string[];
}) {
    const { values, setValue, clearError, fieldErrors, registerField } = useDynamicForm()

    useEffect(() => {
        return registerField({
            name: "eventType",
            required: true,
            validate: (value) => value ? null : "Please select an event type.",
        })
    }, [registerField])

    return (
        <div className="flex-1">
            <FieldLabel required>Event type</FieldLabel>
            <select
                value={values.eventType}
                onChange={(e) => { setValue("eventType", e.target.value); clearError("eventType") }}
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

export function LocationField() {
    const { values, setValue, clearError, fieldErrors, registerField } = useDynamicForm()
    const locationInputRef = useRef<HTMLInputElement>(null)
    const isApplyingAutocompleteRef = useRef(false)
    const setEventLocation = useCallback((location: string) => {
        setValue("eventLocation", location)
    }, [setValue])

    useEffect(() => {
        return registerField({
            name: "eventLocation",
            required: true,
            validate: (value) => String(value).trim() ? null : "Please enter or select a location.",
        })
    }, [registerField])

    useGooglePlacesAutocomplete({
        locationInputRef,
        isApplyingAutocompleteRef,
        setEventLocation,
        clearError,
    })

    function sanitizeLocation(raw: string): string {
        return raw.replace(/<[^>]*>/g, "").trimStart().slice(0, 255)
    }

    return (
        <>
            <GoogleMapsScript />
            <div className="flex-1">
                <FieldLabel required>Event location</FieldLabel>
                <input
                    ref={locationInputRef}
                    type="text"
                    name="street-address"
                    autoComplete="street-address"
                    autoCapitalize="words"
                    value={values.eventLocation}
                    maxLength={255}
                    onChange={(e) => {
                        const nextValue = isApplyingAutocompleteRef.current
                            ? (locationInputRef.current?.value ?? e.target.value)
                            : e.target.value
                        setValue("eventLocation", sanitizeLocation(nextValue))
                        clearError("eventLocation")
                    }}
                    placeholder="Search for a venue or enter an address…"
                    className={`${inputClass} ${fieldErrors.eventLocation ? "border-zestia-red-500" : ""}`}
                />
                {fieldErrors.eventLocation && <p className={errorClass}>{fieldErrors.eventLocation}</p>}
            </div>
        </>
    )
}

export function GuestQuantityField() {
    const { values, setValue, clearError, fieldErrors, registerField } = useDynamicForm()

    useEffect(() => {
        return registerField({
            name: "guestCount",
            required: true,
            validate: (value) => Number(value) > 0 ? null : "Please enter at least one guest.",
        })
    }, [registerField])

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
                value={values.guestCount ? String(values.guestCount) : ""}
                maxLength={255}
                onChange={(e) => {
                    const nextValue = sanitizeGuestCount(e.target.value)
                    setValue("guestCount", parseInt(nextValue, 10) || 0)
                    clearError("guestCount")
                }}
                className={`${inputClass} ${fieldErrors.guestCount ? "border-zestia-red-500" : ""}`}
            />
            {fieldErrors.guestCount && <p className={errorClass}>{fieldErrors.guestCount}</p>}
        </div>
    )
}

function getDefaultItemPriceCents(item: MenuItem) {
    return item.variants[0]?.display_price ?? item.variants[0]?.price ?? 0
}

export function ItemPicker({
    items,
    label = "Add-ons",
    required = false,
    getPriceCents = getDefaultItemPriceCents,
}: {
    items: MenuItem[];
    label?: string;
    required?: boolean;
    getPriceCents?: (item: MenuItem) => number;
}) {
    const { values, setValue, clearError, fieldErrors, registerField } = useDynamicForm()
    const selectedItemIds = values.selectedItemIds

    useEffect(() => {
        return registerField({
            name: "selectedItemIds",
            required,
            validate: (value) => {
                if (!required) return null
                return Array.isArray(value) && value.length > 0 ? null : "Please select at least one item."
            },
        })
    }, [registerField, required])

    function toggleItem(item: MenuItem) {
        const nextValue = selectedItemIds.includes(item.base_item_id)
            ? selectedItemIds.filter((itemId) => itemId !== item.base_item_id)
            : [...selectedItemIds, item.base_item_id]

        setValue("selectedItemIds", nextValue)
        clearError("selectedItemIds")
    }

    return (
        <div className="space-y-2">
            <FieldLabel required={required}>{label}</FieldLabel>
            <div className="space-y-2">
                {items.map((item) => {
                    const checked = selectedItemIds.includes(item.base_item_id)
                    const priceCents = getPriceCents(item)

                    return (
                        <label
                            key={item.base_item_id}
                            className={`flex items-center justify-between gap-3 px-4 py-3 rounded-lg border cursor-pointer select-none transition-colors duration-150 ${checked
                                ? "border-zestia-red-500 bg-red-50"
                                : "border-stone-200 hover:border-stone-300"
                                }`}
                        >
                            <div className="flex items-center gap-3">
                                <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => toggleItem(item)}
                                    className="accent-zestia-red-500 w-4 h-4 shrink-0"
                                />
                                <span className={`text-sm font-semibold ${checked ? "text-zestia-red-500" : "text-stone-600"}`}>
                                    {item.name}
                                </span>
                            </div>
                            {priceCents > 0 && (
                                <span className="text-sm text-stone-400 shrink-0">
                                    +{fmt(priceCents)}/person
                                </span>
                            )}
                        </label>
                    )
                })}
            </div>
            {fieldErrors.selectedItemIds && <p className={errorClass}>{fieldErrors.selectedItemIds}</p>}
        </div>
    )
}

export function AdditionalHoursField({
    includedHours,
    hourlyRateCents,
    label = "Additional hours",
}: {
    includedHours: number;
    hourlyRateCents: number;
    label?: string;
}) {
    const { values, setValue, registerField } = useDynamicForm()
    const additionalHours = values.additionalHours

    useEffect(() => {
        return registerField({
            name: "additionalHours",
            validate: (value) => Number(value) >= 0 ? null : "Additional hours cannot be negative.",
        })
    }, [registerField])

    return (
        <div className="space-y-1">
            <FieldLabel>
                {label}
                <span className="ml-2 text-stone-400 font-normal normal-case text-xs">
                    (beyond {includedHours} hrs included)
                </span>
            </FieldLabel>
            <div className="flex items-center gap-3">
                <button
                    type="button"
                    onClick={() => setValue("additionalHours", Math.max(0, additionalHours - 1))}
                    className="w-10 h-10 rounded-full border border-stone-200 text-stone-600 font-bold text-lg flex items-center justify-center hover:border-zestia-red-500 hover:text-zestia-red-500 transition-colors"
                    aria-label="Decrease hours"
                >
                    -
                </button>
                <span className="text-stone-800 font-extrabold text-xl w-8 text-center">{additionalHours}</span>
                <button
                    type="button"
                    onClick={() => setValue("additionalHours", additionalHours + 1)}
                    className="w-10 h-10 rounded-full border border-stone-200 text-stone-600 font-bold text-lg flex items-center justify-center hover:border-zestia-red-500 hover:text-zestia-red-500 transition-colors"
                    aria-label="Increase hours"
                >
                    +
                </button>
                <span className="text-sm text-stone-400">
                    {additionalHours > 0 ? `+${fmt(additionalHours * hourlyRateCents)} total` : `${fmt(hourlyRateCents)}/hr`}
                </span>
            </div>
        </div>
    )
}

export function Comments() {
    const { values, setValue } = useDynamicForm()

    function sanitizeComment(raw: string): string {
        return raw.replace(/<[^>]*>/g, "").trimStart().slice(0, 255)
    }

    return (
        <div className="flex-1">
            <FieldLabel>Additional notes</FieldLabel>
            <textarea
                value={values.notes}
                maxLength={255}
                onChange={(e) => setValue("notes", sanitizeComment(e.target.value))}
                placeholder="Parking instructions, dietary restrictions, special requests…"
                rows={4}
                className={`${inputClass} resize-none`}
            />
        </div>
    )
}