"use client";
import Title from "@/components/layout/Title"
import Mission from "@/components/Mission"
import Form from "@/components/Form"
import DynamicForm, { type DynamicFormValues } from "@/app/food-truck/components/Form"
import { CartStore } from "@zorgo/universal/store"
import { useRouter } from "next/navigation"




export default function Catering() {
    const router = useRouter()

    async function handleCateringSubmit(values: DynamicFormValues) {
        CartStore.getState().setCustomer({
            first_name: values.firstName,
            last_name: values.lastName,
            email: values.email,
            phone: values.phone.replace(/\D/g, ""),
            allow_marketing: false,
        })
        router.push("/cart")
    }

    return (
        <div className="bg-stone-50 min-h-screen">
            <Title title="Catering" image="/images/catering.png" />

            <div className="w-[90vw] mx-auto bg-blue-500 rounded-xl border border-stone-200 p-6 md:p-10 space-y-10">
                < DynamicForm
                    showName={true}
                    showPhone={true}
                    showEmail={true}
                    showEventType={true}
                    showDateTime={true}
                    showLocation={true}
                    showGuestQuantity={true}
                    showComments={true}
                    onSubmit={handleCateringSubmit}
                    submitLabel="Continue to cart"
                />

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
