"use client"

import { foodTruckInfo } from "@/lib/foodTruck"
import { useState } from "react"
import {
    DynamicFormShell,
    NameFields,
    PhoneField,
    EmailField,
    DateTime,
    LocationField,
    DiscreteNumberField,
    ClickableField,
    ConditionalRenderer,
    SubmitButton,
    TextField,
    useFormStatus,
    Header,
} from "@zorgo-website-core/src/components/Form"
import FoodTruckAdditionalHours from "@/components/FoodTruckAdditionalHours"
import FoodTruckPriceEstimate, { computeFoodTruckTotal } from "@/components/FoodTruckPriceEstimate"
import DetailCard from "@/components/DetailCard"
import Title from "@/components/layout/Title"
import { API_BASE_URL } from "@zorgo/universal/constants"

const EVENT_TYPES = ["Private Party", "Corporate Event", "Public Event", "Other"]

function SubmitError() {
    const { isError } = useFormStatus()
    if (!isError) return null
    return (
        <p className="text-zestia-red-500 font-medium text-sm">
            Something went wrong. Please try again, or call us directly.
        </p>
    )
}

function NewFoodTruckForm() {
    const { meta, addOns } = foodTruckInfo
    const [submittedName, setSubmittedName] = useState("")
    const [submittedEmail, setSubmittedEmail] = useState("")
    const [sent, setSent] = useState(false)

    const now = new Date()
    const pad = (n: number) => n.toString().padStart(2, "0")
    const defaultDate = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
    const defaultTime = `${pad(now.getHours())}:${pad(now.getMinutes())}`

    async function handleSubmit(raw: Record<string, unknown>) {
        const total = computeFoodTruckTotal(raw)
        const res = await fetch(`${API_BASE_URL}/contact/quote`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                type: "foodTruckInquiry",
                firstName: raw.firstName,
                lastName: raw.lastName,
                email: raw.email,
                phone: raw.phone,
                eventType: (raw.eventType as string[])?.[0] ?? "",
                eventDate: raw.date,
                startTime: raw.time,
                eventLocation: raw.eventLocation,
                guests: Number(raw.guestCount),
                addOns: raw.addOns ?? [],
                extraHours: Number(raw.extraHours) || 0,
                estimatedTotalCents: total.rawTotal,
                estimatedTotalDollars: total.grandTotal,
                notes: raw.notes ?? "",
            }),
        })
        if (!res.ok) throw new Error("Failed to send")
        setSubmittedName(raw.firstName as string)
        setSubmittedEmail(raw.email as string)
        setSent(true)
    }

    if (sent) {
        return (
            <div className="w-[90vw] mx-auto bg-white rounded-xl border border-stone-200 p-10 text-center space-y-4">
                <h3 className="text-2xl font-extrabold text-stone-800">We got your request!</h3>
                <p className="text-stone-500 max-w-md mx-auto">
                    Thanks, {submittedName}! We'll review your quote and get back to you at{" "}
                    <span className="font-semibold text-stone-700">{submittedEmail}</span> as soon as possible.
                </p>
            </div>
        )
    }

    return (
        <DynamicFormShell
            onSubmit={handleSubmit}
            className="w-full bg-white rounded-xl border border-stone-200 p-6 md:p-10 space-y-10"
        >
            <div>
                <h2 className="text-zestia-red-500 font-extrabold text-3xl">Event Booking Form</h2>
                <p className="text-stone-500 mt-1 text-sm">
                    Tell us about your event and we'll be in touch with you ASAP!
                </p>
            </div>

            <NameFields
                fieldClassName="form-input"
                fieldLabelClassName="form-default-label"
                fieldErrorClassName="form-error"
            />

            <ClickableField
                fieldId="eventType"
                label="Event type"
                required={true}
                minSelections={1}
                maxSelections={1}
                fieldLabelClassName="form-default-label"
                fieldErrorClassName="form-error"
                optionActiveClassName="form-option-selected"
                optionActiveLabelClassName="form-option-selected-label"
                inputClassName="form-option-check"
                options={EVENT_TYPES.map(t => ({ label: t, value: t, disabled: false }))}
            />

            <DateTime
                fieldClassName="form-input"
                fieldLabelClassName="form-default-label"
                fieldErrorClassName="form-error"
                dateLabel="Event date"
                timeLabel="Start time"
                minDate={new Date()}
                minimumNoticeHours={0}
                dateInitialValue={defaultDate}
                timeInitialValue={defaultTime}
            />

            <LocationField
                fieldClassName="form-input"
                fieldLabelClassName="form-default-label"
                fieldErrorClassName="form-error"
            />

            <DiscreteNumberField
                fieldId="guestCount"
                label="Number of guests"
                fieldClassName="form-input"
                fieldLabelClassName="form-default-label"
                fieldErrorClassName="form-error"
                placeholder="50"
                initialValue="50"
                min={1}
            />

            <ClickableField
                fieldId="addOns"
                label="Add-ons"
                required={false}
                minSelections={0}
                maxSelections={addOns.length}
                fieldLabelClassName="form-default-label"
                fieldErrorClassName="form-error"
                optionActiveClassName="form-option-selected"
                optionActiveLabelClassName="form-option-selected-label"
                optionSublabelClassName="text-sm text-stone-400 shrink-0"
                inputClassName="form-option-check"
                options={addOns.map(a => ({
                    label: a.item,
                    value: a.item,
                    disabled: false,
                    description: a.description,
                    sublabel: `+${(a.pricePerPerson / 100).toLocaleString("en-US", { style: "currency", currency: "USD" })}/person`,
                }))}
            />

            <FoodTruckAdditionalHours />

            <FoodTruckPriceEstimate />

            <ConditionalRenderer whenFormVal={v => computeFoodTruckTotal(v).rawTotal < meta.minimumBookingFee}>
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 space-y-3">
                    <p className="font-extrabold text-amber-800 text-base">
                        Your estimate is below our{" "}
                        {(meta.minimumBookingFee / 100).toLocaleString("en-US", { style: "currency", currency: "USD" })} minimum
                    </p>
                    <p className="text-sm text-amber-700">
                        Food truck bookings require a minimum of{" "}
                        {(meta.minimumBookingFee / 100).toLocaleString("en-US", { style: "currency", currency: "USD" })}.
                        Try increasing your guest count or adding items above, or consider our catering
                        service which is better suited for smaller events.
                    </p>
                    <a
                        href="/catering"
                        className="inline-block mt-1 px-6 py-2.5 rounded-xl bg-amber-600 text-white text-sm font-bold hover:bg-amber-700 transition"
                    >
                        View Catering Options
                    </a>
                </div>
            </ConditionalRenderer>

            <ConditionalRenderer whenFormVal={v => computeFoodTruckTotal(v).rawTotal >= meta.minimumBookingFee}>
                <div className="space-y-10">
                    <EmailField
                        fieldClassName="form-input"
                        fieldLabelClassName="form-default-label"
                        fieldErrorClassName="form-error"
                        placeholder="jane@example.com"
                    />

                    <PhoneField
                        fieldClassName="form-input"
                        fieldLabelClassName="form-default-label"
                        fieldErrorClassName="form-error"
                    />

                    <TextField
                        fieldId="notes"
                        label="Additional notes"
                        placeholder="Parking instructions, dietary restrictions, special requests…"
                        fieldClassName="form-input"
                        fieldLabelClassName="form-default-label"
                        fieldErrorClassName="form-error"
                        required={false}
                    />

                    <div className="pt-2 space-y-3">
                        <SubmitButton
                            label="Send Quote Request"
                            loadingLabel="Sending…"
                            className="w-full sm:w-auto px-10 py-3.5 rounded-xl bg-zestia-red-500 text-white font-bold text-base hover:bg-zestia-red-600 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed transition"
                        />
                        <SubmitError />
                    </div>
                </div>
            </ConditionalRenderer>
        </DynamicFormShell>
    )
}



export default function FoodTruck() {
    return (
        <div className="bg-stone-50 min-h-screen">
            <Title title="Food Truck" image="/images/realLifeTruck.png" />

            <div className="space-y-8 pt-4 w-[90vw] mx-auto max-w-[800px]">

                <div className="pt-8">
                    <Header
                        titleClassName={"text-5xl font-extrabold"}
                        subtitleClassName={"text-zestia-gray-500 text-lg font-bold"}
                        title="Book our food truck for your next event"
                        subtitle="Place a catering order in minutes directly from our site!"
                    />
                </div>

                <DetailCard
                    header="By default, our truck includes"
                    items={[
                        {
                            itemHeader: "Gyro Bar",
                            itemDescription:
                                `Hand-cut meat wrapped in hand-pressed golden pita,
                                topped with vegetables and house-made YCG.`
                        },
                        {
                            itemHeader: "Add-ons",
                            itemDescription:
                                `Hand-cut meat wrapped in hand-pressed golden pita,
                                topped with vegetables and house-made YCG.`
                        },
                        {
                            itemHeader: "Utensils",
                            itemDescription:
                                `Crispy, golden, and crunchy. No Greek meal is
                                 complete without them.`
                        },
                    ]}
                />

                <NewFoodTruckForm />

            </div>

        </div>
    )
}

