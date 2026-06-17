"use client";
import Title from "@/components/layout/Title"
import Mission from "@/components/Mission"
import { LocationStore } from "@zorgo/universal/store"
import { useRouter } from "next/navigation"
import { useRef, useEffect, useState } from "react"
import { useCateringConfig, useLocation, useMenu } from "@zorgo-website-core";
import { RuleSelection, Selection } from "@zorgo/universal/interfaces";

import { GYRO_BAR_BASE_ITEM_ID, GYRO_BAR_PRICE_CENTS, GYRO_BAR_ITEM_ID, GYRO_BAR_CATEGORY_ID } from "@zorgo-website-core/src/hooks/useMenu";
import { getNearestPreferredTime, getLocationHoursForDate } from "@zorgo/universal/utils/locationUtils";
import { formatInTimeZone, toDate } from "date-fns-tz";
import { LOCATION_ORDERING_TIMEZONE } from "@zorgo/universal/utils/locationOrderingAvailability";

import { useCart } from "@zorgo-website-core";

// known base item


import {
    DynamicFormShell,
    NameFields,
    PhoneField,
    Header,
    TextField,
    SectionLabel,
    DateTime,
    ConditionalRenderer,
    LocationField,
    GuestCountField,
    ClickableField,
    SubmitButton,
    EmailField,
    PricePreview,
    CheckboxField,
    DiscreteNumberField,
    useField,
} from "@zorgo-website-core/src/components/Form";
import type { CateringRuleGroup } from "@zorgo-website-core/src/hooks/useMenu";



function getCateringButtonLabel(values: Record<string, unknown>): string {




    if (!values.lastName) return "Hungry yet?"


    if (!values.tosConsent) return "Almost there..."

    return "Next"
}

// todo: get food truck to use dis
function DetailCard(
    {
        header,
        items
    }: {
        header: string
        items: { itemHeader: string, itemDescription: string }[]
    }) {
    return (

        <div className="w-full space-y-4">
            <p className="text-xs font-semibold uppercase tracking-widest text-stone-400">
                {header}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {items.map((i, index) => (

                    <div key={index} className="rounded-xl border border-stone-200 bg-white p-5 space-y-1.5">
                        <p className="font-bold text-stone-800">{i.itemHeader}</p>
                        <p className="text-sm text-stone-500 leading-relaxed">
                            {i.itemDescription}
                        </p>
                    </div>

                ))}

            </div>
        </div>
    )
}

function useFloatingSubmitButton() {

    const submitSentinelRef = useRef<HTMLDivElement>(null)
    const [showSticky, setShowSticky] = useState(false)
    const [stickyRect, setStickyRect] = useState<{ left: number; width: number } | null>(null)
    const STICKY_BOTTOM_PX = 24

    function updateStickyState() {
        const btn = submitSentinelRef.current?.querySelector('button')
        if (!btn) return
        const { left, width, bottom } = btn.getBoundingClientRect()
        setStickyRect(prev => (prev?.left === left && prev?.width === width ? prev : { left, width }))
        setShowSticky(bottom > window.innerHeight - STICKY_BOTTOM_PX)
    }

    useEffect(() => {
        updateStickyState()
        window.addEventListener('scroll', updateStickyState, { passive: true })
        window.addEventListener('resize', updateStickyState)
        return () => {
            window.removeEventListener('scroll', updateStickyState)
            window.removeEventListener('resize', updateStickyState)
        }
    }, [])

    return { submitSentinelRef, showSticky, stickyRect }
}

const CATERING_MIN_NOTICE_HOURS = 48
const CATERING_PREFERRED_TIME = "13:15:00"

function getDefaultCateringDateTime() {
    const now = new Date()
    const todayStr = formatInTimeZone(now, LOCATION_ORDERING_TIMEZONE, "yyyy-MM-dd")
    const preferredTimeDate = toDate(`${todayStr}T${CATERING_PREFERRED_TIME}`, { timeZone: LOCATION_ORDERING_TIMEZONE })
    const nearest = getNearestPreferredTime(CATERING_MIN_NOTICE_HOURS, preferredTimeDate, now)
    return {
        date: formatInTimeZone(nearest, LOCATION_ORDERING_TIMEZONE, "yyyy-MM-dd"),
        time: formatInTimeZone(nearest, LOCATION_ORDERING_TIMEZONE, "HH:mm"),
    }
}


function ChildRuleField({ parentFieldId, child }: { parentFieldId: string; child: CateringRuleGroup }) {
    const { value } = useField<string[]>(parentFieldId)
    if (!value?.length) return null
    return (
        <div className="pl-4 border-l-2 border-stone-200">
            <ClickableField
                fieldId={`rule_${child.ruleId}`}
                label={child.groupName}
                required={child.minSelection > 0}
                minSelections={child.minSelection}
                maxSelections={child.maxSelection}
                fieldLabelClassName="form-default-label"
                optionActiveClassName="form-option-selected"
                optionActiveLabelClassName="form-option-selected-label"
                fieldErrorClassName="form-error"
                inputClassName="form-option-check"
                options={child.options.map(opt => ({
                    label: opt.label,
                    value: opt.value,
                    sublabel: opt.sublabel,
                    description: opt.description,
                    disabled: false,
                }))}
            />
        </div>
    )
}

function CateringForm() {
    const router = useRouter()

    // data population
    const {
        cateringAddOns,
        cateringRuleGroups
    } = useMenu()

    const {
        maximum_percent_off,
        full_discount_at,
        is_active
    } = useCateringConfig()

    const { locations } = useLocation()

    const {
        addItem,
        setCustomer,
        setTimeRequested,
        setLocationId,
        setOrderType
    } = useCart()


    const { date: defaultDate, time: defaultTime } = getDefaultCateringDateTime()

    // for the floating button
    const {
        submitSentinelRef,
        showSticky,
        stickyRect
    } = useFloatingSubmitButton()


    async function handleSubmit(raw: Record<string, unknown>) {

        // step 1. deconstruct raw form values we got from the submit
        const values = raw as {
            firstName: string
            lastName: string
            phone: string
            email: string
            date: string
            time: string
            guestCount: number
            cateringItemOptions: string[]
            notes?: string
            pickupLocation: string
            [key: `rule_${number}`]: string[]   // one key per rule group
        }

        console.log("values:", values)


        // step 2. build rule selections
        const ruleSelections: RuleSelection[] = cateringRuleGroups.flatMap(group => {
            const selected = (values[`rule_${group.ruleId}`] ?? []) as string[]
            if (!selected.length) return []

            return [{
                rule_id: group.ruleId,
                group_name: group.groupName,
                selections: selected.map(optValue => {
                    const opt = group.options.find(o => o.value === optValue)!
                    const [type, rawId] = optValue.split("::") as ["item" | "component", string]

                    return {
                        type,
                        id: Number(rawId),
                        quantity: 1,
                        upcharge: opt.upcharge,
                        name: opt.label,
                    } satisfies Selection
                }),
            }]
        })

        // step 3. set the customer
        setCustomer({
            first_name: values.firstName,
            last_name: values.lastName,
            phone: values.phone.replace(/\D/g, ""),
            email: values.email,
        })

        // step 4. build ISO timestamp from date + time
        const timeRequested = new Date(`${values.date}T${values.time}:00`).toISOString()

        const guestCount = Number(values.guestCount)

        addItem({
            item_id: GYRO_BAR_ITEM_ID,
            base_item_id: GYRO_BAR_BASE_ITEM_ID,
            name: "Gyro Bar",
            quantity: guestCount,
            price: GYRO_BAR_PRICE_CENTS,
            category_id: GYRO_BAR_CATEGORY_ID,
            is_catering: true,
            per_person: true,
            comments: values.notes ?? undefined,
            selections: ruleSelections,
        })

        setTimeRequested(timeRequested)
        setLocationId(Number(values.pickupLocation))
        setOrderType(2)

        router.push("/payment");

    }

    return (
        <DynamicFormShell onSubmit={handleSubmit} className="w-full bg-white rounded-xl border border-stone-200 p-6 md:p-10 space-y-10">



            <SectionLabel
                className="form-section-label"
                label="What can we get for you?" />

            <div className="space-y-6">
                <ClickableField
                    fieldId="_gyroBarBase"
                    showLabel={false}
                    label="Gyro Bar"
                    minSelections={1}
                    maxSelections={1}
                    required={false}
                    disabled={true}
                    initialValue={["gyro_bar"]}
                    fieldLabelClassName="form-default-label"
                    optionActiveClassName="form-option-selected"
                    optionActiveLabelClassName="form-option-selected-label"
                    fieldErrorClassName="form-error"
                    inputClassName="form-option-check"
                    options={[{ label: "Gyro Bar", value: "gyro_bar", disabled: true }]}
                />
                <div className="pl-4 border-l-2 border-stone-200">
                    <ClickableField
                        fieldId="_gyroBarDefaultComponents"
                        label="Included"
                        minSelections={0}
                        maxSelections={3}
                        required={false}
                        disabled={true}
                        initialValue={["white_pita", "tomato", "sliced_onion"]}
                        fieldLabelClassName="form-default-label"
                        optionActiveClassName="form-option-selected"
                        optionActiveLabelClassName="form-option-selected-label"
                        fieldErrorClassName="form-error"
                        inputClassName="form-option-check"
                        options={[
                            { label: "White Pita", value: "white_pita", disabled: true },
                            { label: "Tomato", value: "tomato", disabled: true },
                            { label: "Sliced Onion", value: "sliced_onion", disabled: true },
                        ]}
                    />
                </div>
            </div>

            {
                cateringRuleGroups
                    .filter(group => !group.childOf)
                    .map(group => {
                        const childGroups = cateringRuleGroups.filter(g => g.childOf === group.ruleId)
                        return (
                            <div key={group.ruleId} className="space-y-6">
                                <ClickableField
                                    fieldId={`rule_${group.ruleId}`}
                                    label={group.groupName}
                                    required={group.required}
                                    minSelections={group.minSelection}
                                    maxSelections={group.maxSelection}
                                    fieldLabelClassName="form-default-label"
                                    optionActiveClassName="form-option-selected"
                                    optionActiveLabelClassName="form-option-selected-label"
                                    fieldErrorClassName="form-error"
                                    inputClassName="form-option-check"
                                    options={group.options.map(opt => ({
                                        label: opt.label,
                                        value: opt.value,
                                        sublabel: opt.sublabel,
                                        description: opt.description,
                                        disabled: false,
                                    }))}
                                />
                                {childGroups.map(child => (
                                    <ChildRuleField
                                        key={child.ruleId}
                                        parentFieldId={`rule_${group.ruleId}`}
                                        child={child}
                                    />
                                ))}
                            </div>
                        )
                    })
            }

            <PricePreview
                items={[
                    {
                        id: GYRO_BAR_BASE_ITEM_ID.toString(),
                        name: "Gyro Bar",
                        priceCents: GYRO_BAR_PRICE_CENTS,
                        isBase: true,
                    },
                    ...cateringAddOns.map(item => ({
                        id: item.base_item_id.toString(),
                        name: item.name,
                        priceCents: item.price_cents ?? 0,
                    })),
                ]}
                ruleGroups={cateringRuleGroups}

                bulkDiscount={{ maximum_percent_off, full_discount_at, is_active }}
                className="mt-4 rounded-lg bg-white p-4 shadow-sm"
            />


            <ConditionalRenderer whenMediaQuery="(max-width: 768px)">



                <GuestCountField
                    fieldClassName="form-input"
                    fieldLabelClassName="form-default-label"
                    fieldErrorClassName="form-error"
                    sliderClassName="zestia-slider flex-[3]"
                    step={10}
                    max={750}
                />
            </ConditionalRenderer>

            <ConditionalRenderer whenMediaQuery="(min-width: 768px)">

                <DiscreteNumberField
                    fieldId="guestCount"
                    fieldClassName="form-input"
                    fieldLabelClassName="form-default-label"
                    fieldErrorClassName="form-error"
                    disabled={false}
                    step={10}
                    max={750}
                />
            </ConditionalRenderer>



            <SectionLabel
                label="Fulfillment"
                className="form-section-label" />

            <ClickableField
                fieldId="fulfillmentOption"
                label="How would you like to collect your meal?"
                minSelections={1}
                maxSelections={1}
                required={true}
                fieldLabelClassName="form-default-label"
                optionActiveClassName="form-option-selected"
                optionActiveLabelClassName="form-option-selected-label"
                fieldErrorClassName="form-error"
                inputClassName="form-option-check"
                options={[
                    { label: "Pickup", value: "pickup", disabled: true },
                ]}
                initialValue={["pickup"]}

            />


            <ConditionalRenderer whenFormVal={v => v.fulfillmentOption === "pickup"}>

                {locations.length > 0 && (
                    <ClickableField
                        key="pickupLocation"
                        fieldId="pickupLocation"
                        label="Pickup Location"
                        required={true}
                        minSelections={1}
                        maxSelections={1}
                        fieldLabelClassName="form-default-label"
                        optionActiveClassName="form-option-selected"
                        optionActiveLabelClassName="form-option-selected-label"
                        fieldErrorClassName="form-error"
                        inputClassName="form-option-check"
                        options={locations.map(opt => ({
                            label: opt.name,
                            value: opt.location_id.toString(),
                            disabled: false,
                        }))}
                    />
                )}

                <DateTime
                    dateLabel="Pickup Date"
                    timeLabel="Pickup Time"
                    fieldClassName="form-input"
                    fieldLabelClassName="form-default-label"
                    fieldErrorClassName="form-error"
                    disabled={false}
                    minimumNoticeHours={CATERING_MIN_NOTICE_HOURS}
                    minDate={new Date()}
                    dateInitialValue={defaultDate}
                    timeInitialValue={defaultTime}
                    timeBounds={(values) => {
                        const locationId = values["pickupLocation"] as string | undefined
                        const date = values["date"] as string | undefined
                        if (!locationId || !date) return {}
                        const loc = locations.find(l => l.location_id.toString() === locationId)
                        if (!loc) return {}
                        const { open, close } = getLocationHoursForDate(loc, date)
                        return { min: open ?? undefined, max: close ?? undefined }
                    }}
                />

            </ConditionalRenderer>

            <ConditionalRenderer whenFormVal={v => v.fulfillmentOption === "delivery"}>
                <DateTime
                    dateLabel="Delivery Date"
                    timeLabel="Delivery Time"
                    fieldClassName="form-input"
                    fieldLabelClassName="form-default-label"
                    fieldErrorClassName="form-error"
                    disabled={false}
                    minimumNoticeHours={CATERING_MIN_NOTICE_HOURS}
                    minDate={new Date()}
                    initialValue={{ date: defaultDate, time: defaultTime }}
                />
            </ConditionalRenderer>


            <ConditionalRenderer whenFormVal={v => v.fulfillmentOption === "delivery"}>
                <LocationField
                    fieldClassName="form-input"
                    showError={true}
                    showLabel={true}
                    fieldLabelClassName="form-default-label"
                    fieldErrorClassName="form-error"
                    disabled={false}
                />

            </ConditionalRenderer>


            <SectionLabel label="About you" className="form-section-label" />

            {/*flex row for name so they're side by side */}
            <NameFields
                fieldClassName="form-input"
                fieldLabelClassName="form-default-label"
                fieldErrorClassName="form-error"
                firstNamePlaceholder="First name"
                lastNamePlaceholder="Last name"
            />

            <PhoneField
                fieldClassName="form-input"
                fieldLabelClassName="form-default-label"
                fieldErrorClassName="form-error"
                disabled={false}
            />

            <EmailField
                fieldClassName="form-input"
                fieldLabelClassName="form-default-label"
                fieldErrorClassName="form-error"
                disabled={false}
                placeholder="info@gozestia.com"
            />

            <TextField
                fieldId="notes"
                label="Comments"
                placeholder="Any specific requests?"
                fieldClassName="form-input"
                fieldLabelClassName="form-default-label"
                fieldErrorClassName="form-error"
                disabled={false}
                required={false}
            />


            <CheckboxField
                fieldId="tosConsent"
                label="I agree to the Terms of Service and Privacy Policy"
                required={true}
                fieldLabelClassName="form-default-label"
                fieldErrorClassName="form-error"
                checkboxClassName="form-option-check"
            >
                {`By placing a catering order, I agree to the Terms of Service and Privacy Policy.`}
                <br />
                <a href="/terms#tos-consent" target="_blank" rel="noopener noreferrer" className="underline text-xs">View details</a>
            </CheckboxField>


            <CheckboxField
                fieldId="smsConsent"
                label={`I agree to receive marketing emails from Zestia`}
                required={false}
                fieldLabelClassName="form-default-label"
                fieldErrorClassName="form-error"
                checkboxClassName="form-option-check"
            >
                <em>{`(Optional) `}</em>
                {`Check this to receive promotions and special offers via text message.`}
                <br />
                <a
                    href="/terms#sms-consent"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline text-xs"
                >
                    View details
                </a>
            </CheckboxField>


            <div ref={submitSentinelRef} className={showSticky ? 'invisible' : ''}>
                <SubmitButton
                    label="Proceed to Payment"
                    labelFn={getCateringButtonLabel}
                    loadingLabel="Submitting..."
                    className="
                    bg-zestia-red-500 text-white rounded-xl px-4 py-3 text-base font-semibold
                    hover:enabled:bg-zestia-red-600
                    disabled:bg-stone-300 disabled:text-stone-500 disabled:cursor-not-allowed
                    w-full md:w-64 mx-auto
                    "
                />
            </div>

            {showSticky && stickyRect && (
                <div
                    className="fixed z-50 bottom-6 drop-shadow-xl"
                    style={{ left: stickyRect.left, width: stickyRect.width }}
                >
                    <SubmitButton
                        label="Proceed to Payment"
                        labelFn={getCateringButtonLabel}
                        loadingLabel="Submitting..."
                        className="
                        w-full bg-zestia-red-500 text-white rounded-xl px-4 py-3 text-base font-semibold
                        hover:enabled:bg-zestia-red-600
                        disabled:bg-stone-300 disabled:text-stone-500 disabled:cursor-not-allowed
                        "
                    />
                </div>
            )}


        </DynamicFormShell>

    )
}


export default function Catering() {


    return (
        <div className="bg-stone-50 min-h-screen">
            <Title title="Catering" image="/images/catering_header.jpg" />

            <div className="space-y-8 pt-4 w-[90vw] mx-auto max-w-[800px]">


                <div className="pt-4">
                    <Header
                        titleClassName={"text-5xl font-extrabold"}
                        subtitleClassName={"text-zestia-gray-500 text-lg font-bold"}
                        title="Order Catering with Zestia"
                        subtitle="Tell us more! We'll process your order as soon as we recieve it."
                    />

                </div>



                <DetailCard

                    header="What comes with a Zestia catering order?"
                    items={[
                        {
                            itemHeader: "Gyro Bar",
                            itemDescription:
                                `A gyro bar is a self-serve station with 
                                a variety of toppings and sauces.`
                        },
                        {
                            itemHeader: "Add-ons",
                            itemDescription:
                                `Customize what comes with your gyro 
                                bar to your heart's desire!`
                        },
                        {
                            itemHeader: "Utensils",
                            itemDescription:
                                `Forks, knives, napkins and more are
                                provided upon request.`
                        },
                    ]}
                />
                <CateringForm />


            </div>




        </div>
    )
}
