"use client";
import Title from "@/components/layout/Title"
import Mission from "@/components/Mission"
import Form from "@/components/Form"
import DynamicForm, {
    type DynamicFormSubmitValues,
} from "@/app/food-truck/components/Form"
import * as FormModule from "@/app/food-truck/components/Form"
import { CartStore } from "@zorgo/universal/store"
import { useRouter } from "next/navigation"
import { MenuItem } from "@zorgo-website-core/src";
import { foodTruckInfo } from "@/lib/foodTruck";


// pull menu items marked catering from useMenu
const cateringAddOnItems: MenuItem[] = []


export default function Catering() {
    const router = useRouter()

    // what to do on submit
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
                <DynamicForm onSubmit={(values) => { console.log("submitted", values) }}>
                    <FormModule.Header
                        title="Catering Order Form"
                        subtitle="Customize your catering order to exactly your liking!"
                    />
                    <FormModule.NameFields />
                    <FormModule.PhoneField />
                    <FormModule.EmailField />
                    <FormModule.EventTypeField />
                    <FormModule.DateTimeField /> {/*should have props for time constraints */}
                    <FormModule.LocationField />
                    <FormModule.GuestQuantityField />
                    <FormModule.ItemPicker items={cateringAddOnItems} />
                    <FormModule.AdditionalHoursField
                        includedHours={foodTruckInfo.meta.defaultServiceHours}
                        hourlyRateCents={foodTruckInfo.meta.additionalHoursRate}
                    />
                    <FormModule.Comments />
                </DynamicForm>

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


            < Form category="Catering Inquiry" title={"Got a special request?"} subtitle="Tell us more! We'll get back to you as soon as possible." allowAttachments={true} />

        </div>
    )
}
