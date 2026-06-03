"use client";
import Title from "@/components/layout/Title"
import Mission from "@/components/Mission"
import { FormFields } from "@/components/Form"
import InquiryForm from "@/components/InquiryForm"
import { CartStore } from "@zorgo/universal/store"
import { useRouter } from "next/navigation"
import { useCateringConfig, useMenu } from "@zorgo-website-core";
import DynamicFormShell, { DynamicFormValues } from "@/components/Form/Form"
import { useStore } from "zustand"
import { useFormStore } from "@zorgo/universal/store/FormStore"

const CATERING_INCLUDED_ITEM_ID = 348

export default function Catering() {
    const router = useRouter()
    const { cateringPerPersonItems } = useMenu()
    const { minimum_notice_hours } = useCateringConfig()

    async function handleCateringSubmit(values: DynamicFormValues) {
        CartStore.getState().setCustomer({
            first_name: values.firstName ?? "",
            last_name: values.lastName ?? "",
            email: values.email ?? "",
            phone: values.phone?.replace(/\D/g, "") ?? "",
            allow_marketing: false,
        })
        router.push("/cart")
    }

    return (
        <div className="bg-stone-50 min-h-screen">
            <Title title="Catering" image="/images/catering.png" />

            <div className="w-[90vw] mx-auto   p-6 md:p-10 space-y-10">
                <DynamicFormShell
                    fields={["firstName", "lastName", "email", "phone"]}
                    onSubmit={handleCateringSubmit}
                >
                    <FormFields.Header
                        title="Catering Order Form"
                        subtitle="Customize your catering order to exactly your liking!"
                    />
                    <FormFields.NameFields />
                    <FormFields.CommentsField />
                    <FormFields.AdditionalHoursField
                        includedHours={minimum_notice_hours}
                        hourlyRateCents={5}
                    />
                    <FormFields.MutexCheckbox
                        choices={[
                            { label: "Pick up", value: "pick_up" },
                            { label: "Delivery", value: "delivery" },
                        ]}
                    />
                    <FormFields.ConditionalRenderer when={(values) => values.selectedChoice === "delivery"}>
                        <FormFields.LocationField />
                    </FormFields.ConditionalRenderer>
                    <FormFields.DateTimeField />
                    <FormFields.EventTypeField />
                    <FormFields.GuestQuantityField />
                    <FormFields.LocationField />
                    <FormFields.SubmitButton />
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
