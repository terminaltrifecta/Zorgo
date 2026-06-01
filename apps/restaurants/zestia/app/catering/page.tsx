"use client";
import Title from "@/components/layout/Title"
import Mission from "@/components/Mission"
import Form, { type DynamicFormSubmitValues } from "@/components/Form"
import InquiryForm from "@/components/InquiryForm"
import { CartStore } from "@zorgo/universal/store"
import { useRouter } from "next/navigation"
import { useCateringConfig, useMenu } from "@zorgo-website-core";

// base package always included in catering orders (The Classic Gyro Bar)
const CATERING_INCLUDED_ITEM_ID = 348

export default function Catering() {
    const router = useRouter()
    const { cateringPerPersonItems } = useMenu()
    const { minimum_notice_hours } = useCateringConfig()

    async function handleCateringSubmit(values: DynamicFormSubmitValues) {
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
                <Form onSubmit={handleCateringSubmit}>
                    <Form.Header
                        title="Catering Order Form"
                        subtitle="Customize your catering order to exactly your liking!"
                    />
                    <Form.NameFields />
                    <Form.PhoneField />
                    <Form.EmailField />
                    <Form.ItemPicker
                        items={cateringPerPersonItems}
                        label="Add-ons"
                        appendedItemIds={[CATERING_INCLUDED_ITEM_ID]}
                    />
                    <Form.DateTimeField minimumAcceptableValue={minimum_notice_hours} />
                    <Form.MutexCheckbox
                        label="Fulfillment"
                        choices={[{ label: "Pickup" }, { label: "Delivery" }]}
                    />
                    <Form.ShowWhenField field="selectedChoice" is="delivery" clearOnHide={["eventLocation"]}>
                        <Form.LocationField />
                    </Form.ShowWhenField>
                    <Form.GuestQuantityField />
                    <Form.Comments />
                    <Form.SubmitButton />
                </Form>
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
