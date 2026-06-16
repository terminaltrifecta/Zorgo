"use client";
import Title from "@/components/layout/Title"
import Mission from "@/components/Mission"
import { LocationStore } from "@zorgo/universal/store"
import { useRouter } from "next/navigation"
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
    PricePreview
} from "@zorgo-website-core/src/components/Form";



export default function Catering() {
    const { cateringPerPersonItems, cateringAddOns, cateringRuleGroups } = useMenu()
    const { minimum_notice_hours, maximum_percent_off, full_discount_at, is_active } = useCateringConfig()
    const { locations } = useLocation()
    const { addItem, setCustomer, setTimeRequested, setLocationId, setOrderType } = useCart()
    const router = useRouter()


    console.log("bulk discount config:", maximum_percent_off, full_discount_at, is_active)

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

        setTimeRequested(timeRequested)
        setLocationId(Number(values.pickupLocation))
        setOrderType(2)

        router.push("/cart")
    }


    return (
        <div className="bg-stone-50 min-h-screen">
            <Title title="Catering" image="/images/catering.png" />

            <DynamicFormShell onSubmit={handleSubmit} className="w-[90vw] mx-auto bg-white rounded-xl border border-stone-200 p-6 md:p-10 space-y-10">

                <Header
                    titleClassName={"text-6xl font-extrabold"}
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

                <SubmitButton
                    label="Proceed to Payment"
                    loadingLabel="Submitting..."
                    className="
                    bg-zestia-red-500 text-white rounded-xl px-4 py-3 text-base font-semibold
                    hover:enabled:bg-zestia-red-600
                    disabled:bg-stone-300 disabled:text-stone-500 disabled:cursor-not-allowed
                    w-64 mx-auto
                    "
                />


            </DynamicFormShell>


            <Mission
                eyebrow=""
                heading="Order healthy catering in Metro Detroit"
                body={`Our catering packages are the crowd pleaser for any occasion. Let us take care of the feast so you can focus on what matters most.`}
                imageSrc="/images/platter.png"
                imageAlt="Order healthy catering in Metro Detroit"
                backgroundColor="bg-zestia-red-500"
                buttons={[
                    { text: "Order for Pick up", url: "https://www.ezcater.com/brand/zestia-greek-street-food", variant: "ghost" },
                ]}
            />

        </div>
    )
}
