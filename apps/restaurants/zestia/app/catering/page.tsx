"use client";
import Title from "@/components/layout/Title"
import Mission from "@/components/Mission"
import InquiryForm from "@/components/InquiryForm"
import { CartStore } from "@zorgo/universal/store"
import { useRouter } from "next/navigation"
import { useCateringConfig, useMenu } from "@zorgo-website-core";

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
    LocationField
} from "@/components/Form";

// shape of phone
interface CateringFormValues {
    firstName: string
    lastName: string
    phone: string
    deliveryAddress?: string
}


export default function Catering() {
    const router = useRouter()
    const { cateringPerPersonItems } = useMenu()
    const { minimum_notice_hours } = useCateringConfig()

    async function handleSubmit(raw: Record<string, unknown>) {
        const values = raw as unknown as CateringFormValues
        // values.firstName, values.lastName, values.phone are all typed here
        console.log(values)

    }

    const textInputClass = "flex flex-1 w-full"
    return (
        <div className="bg-stone-50 min-h-screen">
            <Title title="Catering" image="/images/catering.png" />



            <DynamicFormShell onSubmit={handleSubmit} className="w-[90vw] mx-auto flex flex-col p-6 md:p-10 bg-blue-500 space-y-10">

                <Header title="Catering Inquiry" subtitle="Tell us more! We'll get back to you as soon as possible." />

                <SectionLabel label="About you" />

                {/*flex row for name so they're side by side */}
                <NameFields
                    outerClassname={"bg-red-500 flex flex-row w-full gap-2 p-2"}
                    inputClassname={"flex-1"} />


                <PhoneField phoneClassName={textInputClass} showError={true} errorClassName={textInputClass} outerClassName={textInputClass} />
                {/*<EmailField /> */}

                <DateTime
                    minimumNoticeHours={minimum_notice_hours}
                />

                <LocationField showError={true} />


                <ConditionalRenderer when={v => v.selectedChoice === "delivery"}>

                    <FieldError name="deliveryAddress" />
                </ConditionalRenderer>
                {/*
                    // only show address if delivery is selected

                    <ConditionalRenderer when={v => v.selectedChoice === "delivery"}>
                        <LocationField />
                        <FieldError name="deliveryAddress" />
                    </ConditionalRenderer>
                        */}


                {/*
                    <ContentLabel
                    text={"About your event"}
                    
                    */}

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
