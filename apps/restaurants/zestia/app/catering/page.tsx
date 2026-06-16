"use client";
import Title from "@/components/layout/Title"
import Mission from "@/components/Mission"
import { LocationStore } from "@zorgo/universal/store"
import { useRouter } from "next/navigation"
import { useRef, useEffect, useState } from "react"
import { useCateringConfig, useLocation, useMenu } from "@zorgo-website-core";
import { OrderItem, RuleSelection, Selection } from "@zorgo/universal/interfaces";

import { GYRO_BAR_BASE_ITEM_ID, GYRO_BAR_PRICE_CENTS, GYRO_BAR_ITEM_ID, GYRO_BAR_CATEGORY_ID } from "@zorgo-website-core/src/hooks/useMenu";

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
    CheckboxField
} from "@zorgo-website-core/src/components/Form";



function getCateringButtonLabel(values: Record<string, unknown>): string {
    if (!values.guestCount) return "How many guests?"

    const pickupLocation = values.pickupLocation as string[] | undefined
    if (!pickupLocation?.length) return "Which store?"

    if (!values.date) return "What day?"
    if (!values.time) return "What time?"

    if (!values.firstName) return "First name?"
    if (!values.lastName) return "Last name?"

    if (!values.phone) return "Phone number?"
    if (!values.email) return "Email address?"

    if (!values.tosConsent) return "Do you agree to terms?"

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

        <div className="w-[90vw] mx-auto space-y-4">
            <p className="text-xs font-semibold uppercase tracking-widest text-stone-400">
                {header}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {items.map(i => (

                    <div className="rounded-xl border border-stone-200 bg-white p-5 space-y-1.5">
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
        setStickyRect({ left, width })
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

        const guestCount = values.guestCount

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

        setTimeRequested(new Date(timeRequested).getTime())
        setLocationId(Number(values.pickupLocation))
        setOrderType(2)

        router.push("/payment");

    }

    return (
        <DynamicFormShell onSubmit={handleSubmit} className="w-[90vw] mx-auto bg-white rounded-xl border border-stone-200 p-6 md:p-10 space-y-10">

            <Header
                titleClassName={"text-4xl font-extrabold"}
                subtitleClassName={"text-zestia-gray-500 text-lg font-bold"}
                title="Order Catering with Zestia"
                subtitle="Tell us more! We'll get back to you as soon as possible." />


            <SectionLabel
                className="form-section-label"
                label="What can we get for you?" />

            {
                cateringRuleGroups.map(group => (
                    <ClickableField
                        key={group.ruleId}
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
                            disabled: false,
                        }))}
                    />
                ))}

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

            <GuestCountField
                fieldClassName="form-input"
                fieldLabelClassName="form-default-label"
                fieldErrorClassName="form-error"
                sliderClassName="zestia-slider flex-[3]"
                step={10}
                max={500}
            />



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


            <ConditionalRenderer when={v => v.fulfillmentOption === "pickup"}>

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

                <DateTime
                    dateLabel="Pickup Date"
                    timeLabel="Pickup Time"
                    fieldClassName="form-input"
                    fieldLabelClassName="form-default-label"
                    fieldErrorClassName="form-error"
                    disabled={false}
                    minimumNoticeHours={10}
                    minDate={new Date()}

                />

            </ConditionalRenderer>

            <ConditionalRenderer when={v => v.fulfillmentOption === "delivery"}>
                <DateTime
                    dateLabel="Delivery Date"
                    timeLabel="Delivery Time"
                    fieldClassName="form-input"
                    fieldLabelClassName="form-default-label"
                    fieldErrorClassName="form-error"
                    disabled={false}
                    minimumNoticeHours={10}
                    minDate={new Date()}
                />
            </ConditionalRenderer>


            <ConditionalRenderer when={v => v.fulfillmentOption === "delivery"}>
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
                fieldId="smsConsent"
                label={`I agree to receive marketing emails from Zestia`}
                required={false}
                fieldLabelClassName="form-default-label"
                fieldErrorClassName="form-error"
                checkboxClassName="form-option-check"
                labelClassName="form-option-selected-label"
            >
                {` `} Check this to receive promotions and special
                offers via text message.{" "}
                <a
                    href="/terms#sms-consent"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline text-xs"
                >
                    View details
                </a>
            </CheckboxField>

            <CheckboxField
                fieldId="tosConsent"
                label="I agree to the Terms of Service and Privacy Policy"
                required={true}
                fieldLabelClassName="form-default-label"
                fieldErrorClassName="form-error"
                checkboxClassName="form-option-check"
                labelClassName="form-option-selected-label"
            >
                <em>({`Required`})</em>  {` `}
                {`By placing a catering order, I agree to the Terms of Service and Privacy Policy.`}
                <a
                    href="/terms#tos-consent"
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
                    w-64 mx-auto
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

            <div className="space-y-2 pt-4">


                <DetailCard

                    header="By default, a catering order includes"
                    items={[
                        { itemHeader: "Aiden", itemDescription: "Hand-cut Alazo wrapped in hand-pressed golden pita, topped with vegetables and house-made YCG." },
                        { itemHeader: "Bowls", itemDescription: "Served on a golden bed of seasoned rice pilaf. Same great flavors without the mess." },
                        { itemHeader: "French Fries", itemDescription: "Crispy, golden, and crunchy. No Greek meal is complete without them." },
                    ]}
                />
                <CateringForm />


            </div>




        </div>
    )
}
