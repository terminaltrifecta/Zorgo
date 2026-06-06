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
    RadioField,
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
                    fieldErrorClassName={fieldErrorClass}
                    firstNamePlaceholder="First name"
                    outerClassName="flex flex-col gap-2 md:flex-row md:justify-between"
                    lastNamePlaceholder="Last name"
                    showError={true}
                    showLabel={true}
                    required={true}
                    fieldAsteriskClassName="text-red-500"
                    firstNameInitialValue="George"
                    lastNameInitialValue="Bittas"
                />

                <PhoneField
                    fieldClassName={inputClass}
                    label="Phone number"
                    placeholder="(586) 313-2480"
                    showError={true}
                    showLabel={true}
                    required={true}
                    fieldLabelClassName={defaultLabelClassName}
                    fieldErrorClassName={fieldErrorClass}
                    fieldId="phone"
                    containerClassName="flex flex-col"
                    fieldAsteriskClassName="text-red-500"
                    disabled={false}
                />






                <ConditionalRenderer when={v => v.selectedChoice === "delivery"}>
                    <LocationField
                        showError={true}
                        showLabel={true}
                        className={inputClass} />
                </ConditionalRenderer>

                <SectionLabel label="About your event" />

                {/*
                    <GuestsCount
                    min={10}
                    max={5000}
                    defaultValue={10} // default shouldnt actually be set, just visual
                    */}


                {/*
                    <ContentLabel
                    text={"What can we get for you?"}
                    <
                    */}

                {/*
                    should render a list of items that can be selected, each item should have a checkbox and a label
                    <ItemCol preselectedIds={[id for gyro package goes here]}>
                    
                    
                    */}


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
