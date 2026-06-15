"use client";
import Title from "@/components/layout/Title"
import Mission from "@/components/Mission"
import InquiryForm from "@/components/InquiryForm"
import { CartStore, LocationStore } from "@zorgo/universal/store"
import { useRouter } from "next/navigation"
import { useCateringConfig, useMenu } from "@zorgo-website-core";
import TextField from "@/components/Form/fields/TextField"
import { OrderItem, RuleSelection, Selection } from "@zorgo/universal/interfaces";

import { GYRO_BAR_BASE_ITEM_ID, GYRO_BAR_PRICE_CENTS, GYRO_BAR_ITEM_ID, GYRO_BAR_CATEGORY_ID } from "@zorgo-website-core/src/hooks/useMenu";

import { useCart } from "@zorgo-website-core";

// known base item


import {
    DynamicFormShell,
    NameFields,
    PhoneField,
    Header,
    SectionLabel,
    DateTime,
    ConditionalRenderer,
    LocationField,
    DiscreteNumberField,
    ClickableField,
    SubmitButton,
    EmailField,
} from "@/components/Form";
import PerPersonSummary from "@/components/Form/components/PricePreview";

// shape of phone
interface CateringFormValues {
    firstName: string
    lastName: string
    phone: string
    deliveryAddress?: string
}

const defaultLabelClassName: string = "text-sm font-semibold"

// hardcoded base item — swap for db fetch later


export default function Catering() {
    const { cateringPerPersonItems, cateringAddOns, cateringRuleGroups } = useMenu()
    const { minimum_notice_hours } = useCateringConfig()

    const { addItem, setCustomer, applyCateringPreflight } = useCart()
    const router = useRouter()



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

        // step 4. build time as unix timestamp (date + time)
        const timeRequested = Math.floor(
            new Date(`${values.date}T${values.time}:00`).getTime() / 1000
        )

        // step 5. guest count will pretty much be quantity of gyro bar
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

        // 4. apply catering preflight — sets type, location, scheduled time
        applyCateringPreflight({
            type_id: 3,          // catering pickup — adjust if delivery
            location_id: 21,
            time_requested: timeRequested,
        })

        // need to add this to the form
        const cateringLocation = LocationStore.getState().locations.find(l => l.location_id === 21)
        if (cateringLocation) {
            LocationStore.getState().setSelectedLocation(cateringLocation)
        }

        // 6. navigate — CustomerForm will be pre-filled from step 1
        router.push("/cart")
    }


    const inputClass = "w-full flex-1 rounded-xl border border-stone-200 bg-white px-4 py-3 text-base text-stone-800 placeholder:text-stone-300 focus:outline-none focus:ring-2 focus:ring-zestia-red-500 focus:border-transparent transition"


    const fieldErrorClass = "text-xs text-zestia-red-500 mb-1 font-medium"

    const activeOptionClass = "border-zestia-red-500 bg-red-50"
    const inactiveOptionClass = "text-sm font-semibold text-zestia-red-500"
    const clickableInputClass = "w-4 h-4 shrink-0 accent-zestia-red-500"
    const sectionLabelClass = "text-zestia-red-500"



    return (
        <div className="bg-stone-50 min-h-screen">
            <Title title="Catering" image="/images/catering.png" />

            <DynamicFormShell onSubmit={handleSubmit} className="w-[90vw] mx-auto bg-white rounded-xl border border-stone-200 p-6 md:p-10 space-y-10">

                <Header
                    titleClassName={"text-6xl font-extrabold"}
                    subtitleClassName={"text-zestia-gray-500 text-lg font-bold"}
                    title="Order Catering with Zestia"
                    subtitle="Tell us more! We'll get back to you as soon as possible." />

                <SectionLabel label="About you" className={sectionLabelClass} />

                {/*flex row for name so they're side by side */}
                <NameFields
                    fieldClassName={inputClass}
                    fieldLabelClassName={defaultLabelClassName}
                    fieldErrorClassName={fieldErrorClass}
                    firstNamePlaceholder="First name"
                    lastNamePlaceholder="Last name"
                />

                <PhoneField
                    fieldClassName={inputClass}
                    fieldLabelClassName={defaultLabelClassName}
                    fieldErrorClassName={fieldErrorClass}
                    disabled={false}
                />

                <EmailField
                    fieldClassName={inputClass}
                    fieldLabelClassName={defaultLabelClassName}
                    fieldErrorClassName={fieldErrorClass}
                    disabled={false}
                    placeholder="info@gozestia.com"
                />


                <DiscreteNumberField
                    fieldId="guestCount"
                    fieldClassName={inputClass}
                    fieldLabelClassName={defaultLabelClassName}
                    fieldErrorClassName={fieldErrorClass}
                    disabled={false}
                />

                <SectionLabel label="Fulfillment" className={sectionLabelClass} />

                <ClickableField
                    fieldId="fulfillmentOption"
                    label="How would you like your order?"
                    minSelections={1}
                    maxSelections={1}
                    required={true}
                    fieldLabelClassName={defaultLabelClassName}
                    optionActiveClassName={activeOptionClass}
                    optionActiveLabelClassName={inactiveOptionClass}
                    fieldErrorClassName={fieldErrorClass}
                    inputClassName={clickableInputClass}
                    options={[
                        { label: "Pickup", value: "pickup", disabled: false },
                        { label: "Delivery", value: "delivery", disabled: false },
                    ]}
                />



                <ConditionalRenderer when={v => v.fulfillmentOption === "pickup"}>
                    <DateTime
                        dateLabel="Pickup Date"
                        timeLabel="Pickup Time"
                        fieldClassName={inputClass}
                        fieldLabelClassName={defaultLabelClassName}
                        fieldErrorClassName={fieldErrorClass}
                        disabled={false}
                        minimumNoticeHours={100}
                        minDate={new Date()}

                    />




                </ConditionalRenderer>

                <ConditionalRenderer when={v => v.fulfillmentOption === "delivery"}>
                    <DateTime
                        dateLabel="Delivery Date"
                        timeLabel="Delivery Time"
                        fieldClassName={inputClass}
                        fieldLabelClassName={defaultLabelClassName}
                        fieldErrorClassName={fieldErrorClass}
                        disabled={false}
                        minimumNoticeHours={1000}
                        minDate={new Date()}
                    />
                </ConditionalRenderer>


                <ConditionalRenderer when={v => v.fulfillmentOption === "delivery"}>
                    <LocationField
                        fieldClassName={inputClass}
                        showError={true}
                        showLabel={true}
                        fieldLabelClassName={defaultLabelClassName}
                        fieldErrorClassName={fieldErrorClass}
                        disabled={false}
                    />

                </ConditionalRenderer>


                <SectionLabel
                    className={sectionLabelClass}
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
                            fieldLabelClassName={defaultLabelClassName}
                            optionActiveClassName={activeOptionClass}
                            optionActiveLabelClassName={inactiveOptionClass}
                            fieldErrorClassName={fieldErrorClass}
                            inputClassName={clickableInputClass}
                            options={group.options.map(opt => ({
                                label: opt.label,
                                value: opt.value,
                                sublabel: opt.sublabel,
                                disabled: false,
                            }))}
                        />
                    ))}

                <PerPersonSummary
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
                    guestCountFieldId="discreteNumber"
                    className="mt-4 rounded-lg bg-white p-4 shadow-sm"
                />

                <TextField
                    fieldId="notes"
                    label="Comments"
                    placeholder="Any specific requests?"
                    fieldClassName={inputClass}
                    fieldLabelClassName={defaultLabelClassName}
                    fieldErrorClassName={fieldErrorClass}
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
