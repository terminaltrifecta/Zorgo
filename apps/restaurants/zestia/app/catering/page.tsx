"use client";
import Title from "@/components/layout/Title"
import Mission from "@/components/Mission"
import InquiryForm from "@/components/InquiryForm"
import { CartStore } from "@zorgo/universal/store"
import { useRouter } from "next/navigation"
import { useCateringConfig, useMenu } from "@zorgo-website-core";
import TextField from "@/components/Form/fields/TextField"
import { OrderItem } from "@zorgo/universal/interfaces";

import { GYRO_BAR_BASE_ITEM_ID, GYRO_BAR_PRICE_CENTS, GYRO_BAR_ITEM_ID, GYRO_BAR_CATEGORY_ID } from "@zorgo-website-core/src/hooks/useMenu";

import { useCart } from "@zorgo-website-core";

// known base item


import {
    DynamicFormShell,
    NameFields,
    PhoneField,
    FieldError,
    Header,
    SectionLabel,
    DateTime,
    ConditionalRenderer,
    LocationField,
    DiscreteNumberField,
    DateField,
    ClickableField,
    SubmitButton,
    PricePreview,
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
    const { cateringPerPersonItems, cateringAddOns } = useMenu()
    const { minimum_notice_hours } = useCateringConfig()

    const { addItem, setCustomer, applyCateringPreflight } = useCart()
    const router = useRouter()

    async function handleSubmit(raw: Record<string, unknown>) {
        const values = raw as {
            firstName: string
            lastName: string
            phone: string
            date: string
            time: string
            guestCount: number
            cateringItemOptions: string[]
            notes?: string
        }

        // 1. seed customer info into cart so CartPage fields are pre-filled
        setCustomer({
            first_name: values.firstName,
            last_name: values.lastName,
            phone: values.phone.replace(/\D/g, ""),  // digits only for store
        })

        // 2. combine date + time into unix timestamp for applyCateringPreflight
        const localDatetime = new Date(`${values.date}T${values.time}:00`)
        const timeRequested = Math.floor(localDatetime.getTime() / 1000)

        // 3. add each selected per-person item to the cart
        // guest count multiplies the quantity so cart math works correctly
        const guestCount = values.guestCount ?? 1

        values.cateringItemOptions.forEach(baseItemIdStr => {
            const baseItemId = Number(baseItemIdStr)
            const isGyroBar = baseItemId === GYRO_BAR_BASE_ITEM_ID

            // find the matching item from your items list to get item_id + price
            const match = cateringPerPersonItems.find(
                i => i.base_item_id === baseItemId
            )

            const itemId = isGyroBar ? GYRO_BAR_ITEM_ID : (match?.base_item_id ?? baseItemId)
            const priceCents = isGyroBar ? GYRO_BAR_PRICE_CENTS : (match?.price_cents ?? 0)
            const name = isGyroBar ? "Gyro Bar" : (match?.name ?? "")
            const categoryId = isGyroBar ? GYRO_BAR_CATEGORY_ID : (match?.category_id ?? GYRO_BAR_CATEGORY_ID)

            const orderItem: OrderItem = {
                item_id: itemId,
                base_item_id: baseItemId,
                name,
                quantity: guestCount,   // one per person
                price: priceCents,
                category_id: categoryId,
                is_catering: true,
                per_person: true,
                comments: values.notes ?? undefined,
            }

            addItem(orderItem)
        })

        // 4. apply catering preflight — sets type, location, and scheduled time
        // type_id 3 = catering pickup, adjust if you have a delivery flow
        applyCateringPreflight({
            type_id: 3,
            location_id: 21,   // Zestia location id
            time_requested: timeRequested,
        })

        // 5. navigate to cart — customer fields will be pre-filled from step 1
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

            <DynamicFormShell onSubmit={handleSubmit} className="w-[90vw] mx-auto flex flex-col p-2 md:p-10 space-y-6">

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
                    firstNamePlaceholder="First name"
                    lastNamePlaceholder="Last name"
                />

                <PhoneField
                    fieldClassName={inputClass}
                    fieldLabelClassName={defaultLabelClassName}
                    fieldErrorClassName={fieldErrorClass}
                    disabled={false}
                />


                <DiscreteNumberField
                    fieldClassName={inputClass}
                    fieldLabelClassName={defaultLabelClassName}
                    fieldErrorClassName={fieldErrorClass}
                    disabled={false}
                />

                <ClickableField
                    fieldId="fulfillmentOption"
                    label="Fulfillment"
                    maxSelections={1}
                    minSelections={1}
                    fieldLabelClassName={defaultLabelClassName}
                    optionActiveClassName={activeOptionClass}
                    optionActiveLabelClassName={inactiveOptionClass}
                    inputClassName={clickableInputClass}
                    options={[
                        {
                            label: "Pickup",
                            value: "pickup",
                            disabled: false
                        },
                        {
                            label: "Delivery",
                            value: "delivery",
                            disabled: false
                        },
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

                <ClickableField
                    fieldId="cateringItemOptions"
                    label="Package Options"
                    minSelections={0}
                    maxSelections={Infinity}
                    fieldLabelClassName={defaultLabelClassName}
                    optionActiveClassName={activeOptionClass}
                    optionActiveLabelClassName={inactiveOptionClass}
                    fieldErrorClassName={fieldErrorClass}
                    required={false}
                    inputClassName={clickableInputClass}
                    initialValue={[GYRO_BAR_BASE_ITEM_ID.toString()]}
                    options={[
                        {
                            label: "Gyro Bar",
                            value: GYRO_BAR_BASE_ITEM_ID.toString(),
                            sublabel: `$${(GYRO_BAR_PRICE_CENTS / 100).toFixed(2)}/person`,
                            disabled: true,
                        },
                        ...cateringAddOns.map(item => ({
                            label: item.name,
                            value: item.base_item_id.toString(),
                            sublabel: item.price_cents != null
                                ? `+$${(item.price_cents / 100).toFixed(2)}/person`
                                : undefined,
                            disabled: false,
                        })),
                    ]}
                />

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
                    className="mt-4 rounded-lg bg-white p-4 shadow-sm"
                />

                <TextField
                    fieldId="comments"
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


                {/*
                    label with "any specific requests?"

                    <CommentBox />
                    <FileUpload 
                    maxFiles={5}
                    maxFileSize={10 * 1024 * 1024} // 10MB
                    allowedFileTypes={["image/jpeg", "image/png", "image/webp", "application/pdf"]}
                    onChange={(files) => {
                        console.log(files)
                    }}
                    /> // should allow for multiple files to be uploaded
                    
                    */}

                {/*
                    down here conditionally render the submit button that
                    - adds items to cart
                    - proceeds to payment page

                    also maybe suggest if they'd like to add a la carte items
                */}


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
