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
    ConditionalRenderer,
    FieldError,
} from "@/components/Form";
import { LocationField } from "@/components/Form/_components";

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

            <div className="w-[90vw] mx-auto flex flex-col p-6 md:p-10 bg-blue-500 space-y-10">


                <DynamicFormShell onSubmit={handleSubmit}>

                    <NameFields className={textInputClass} />

                    <PhoneField className={textInputClass} />
                    <FieldError name="phone" />

                    <ConditionalRenderer when={v => v.selectedChoice === "delivery"}>
                        <LocationField />
                        <FieldError name="deliveryAddress" />
                    </ConditionalRenderer>

                    <button type="submit">Submit</button>

                </DynamicFormShell>


            </div>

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

            <InquiryForm category="Catering Inquiry" title={"Got a special request?"} subtitle="Tell us more! We'll get back to you as soon as possible." allowAttachments={true} />
        </div>
    )
}
