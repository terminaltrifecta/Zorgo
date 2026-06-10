"use client";
import Title from "@/components/layout/Title"
import Mission from "@/components/Mission"
import InquiryForm from "@/components/InquiryForm"
import { CartStore } from "@zorgo/universal/store"
import { useRouter } from "next/navigation"
import { useCateringConfig, useMenu } from "@zorgo-website-core";
import TextField from "@/components/Form/fields/TextField"

const CATERING_INCLUDED_ITEM_ID = 348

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
} from "@/components/Form";

// shape of phone
interface CateringFormValues {
    firstName: string
    lastName: string
    phone: string
    deliveryAddress?: string
}

const defaultLabelClassName: string = "text-sm font-semibold"


export default function Catering() {
    const router = useRouter()
    const { cateringPerPersonItems } = useMenu()
    const { minimum_notice_hours } = useCateringConfig()

    async function handleSubmit(raw: Record<string, unknown>) {
        const values = raw as unknown as CateringFormValues
        console.log(values)

    }

    const inputClass = "w-full flex-1 rounded-xl border border-stone-200 bg-white px-4 py-3 text-base text-stone-800 placeholder:text-stone-300 focus:outline-none focus:ring-2 focus:ring-zestia-red-500 focus:border-transparent transition"


    const fieldErrorClass = "text-xs text-zestia-red-500 mb-1 font-medium"

    const activeOptionClass = "border-zestia-red-500 bg-red-50"
    const inactiveOptionClass = "text-sm font-semibold text-zestia-red-500"
    const clickableInputClass = "w-4 h-4 shrink-0 accent-zestia-red-500"


    return (
        <div className="bg-stone-50 min-h-screen">
            <Title title="Catering" image="/images/catering.png" />

            <DynamicFormShell onSubmit={handleSubmit} className="w-[90vw] mx-auto flex flex-col p-6 md:p-10  space-y-10">

                <Header
                    title="Catering Inquiry"
                    subtitle="Tell us more! We'll get back to you as soon as possible." />

                <SectionLabel label="About you" />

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
                <DateField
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


                <SectionLabel label="What can we get for you?" />

                <ClickableField
                    fieldId="cateringItemOptions"
                    label="Package Upgrades"
                    minSelections={0}
                    maxSelections={Infinity}
                    fieldLabelClassName={defaultLabelClassName}
                    optionActiveClassName={activeOptionClass}
                    optionActiveLabelClassName={inactiveOptionClass}
                    inputClassName={clickableInputClass}
                    options={cateringPerPersonItems.map(item => ({
                        label: item.name,
                        value: item.base_item_id.toString(),
                        disabled: false
                    }))}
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
