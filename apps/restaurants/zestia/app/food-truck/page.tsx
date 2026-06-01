"use client"

import Title from "@/components/layout/Title";
import FoodTruckQuoteForm from "./components/FoodTruckQuoteForm";
import GoogleMapsScript from "./components/GoogleMapsScript";
import * as FormModule from "../../components/Form/Form";
import DynamicForm from "../../components/Form/Form";
import { foodTruckBase, foodTruckInfo } from "@/lib/foodTruck";
import type { MenuItem } from "@zorgo-website-core";

const foodTruckAddOnItems: MenuItem[] = foodTruckInfo.addOns.map((addOn, index) => ({
    base_item_id: index + 1,
    category_id: 0,
    franchise_id: 0,
    name: addOn.item,
    variants: [{
        item_id: index + 1,
        name: addOn.item,
        price: addOn.pricePerPerson,
        base_item_id: index + 1,
    }],
    rules: [],
    per_person: true,
}))

function fmt(cents: number) {
    return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" })
}

function fmtWhole(dollars: number) {
    return dollars.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 })
}

function EstimateRow({ label, value, isTotal }: { label: string; value: string; isTotal?: boolean }) {
    if (isTotal) {
        return (
            <div className="flex items-center justify-between pt-3 mt-1 border-t-2 border-zestia-red-500">
                <span className="font-extrabold text-stone-800 text-base uppercase tracking-wide">Estimated Total</span>
                <span className="font-extrabold text-zestia-red-500 text-xl">{value}</span>
            </div>
        )
    }

    return (
        <div className="flex items-center justify-between py-1.5 border-b border-stone-100">
            <span className="text-xs text-stone-500">{label}</span>
            <span className="text-xs font-semibold text-stone-700">{value}</span>
        </div>
    )
}

function FoodTruckEstimateGate() {
    const { values } = FormModule.useDynamicForm()
    const { meta } = foodTruckInfo
    const guests = Math.max(1, values.guestCount || 0)
    const selectedAddOnSubtotalCents = foodTruckAddOnItems
        .filter((item) => values.selectedItemIds.includes(item.base_item_id))
        .reduce((sum, item) => sum + (item.variants[0]?.price ?? 0), 0)
    const perPersonCents = foodTruckBase.basePricePerPerson + selectedAddOnSubtotalCents
    const foodSubtotalCents = perPersonCents * guests
    const serviceFeeCents = foodSubtotalCents * (meta.serviceFee / 100)
    const taxCents = (foodSubtotalCents + serviceFeeCents) * (meta.salesTax / 100)
    const extraHoursCents = values.additionalHours * meta.additionalHoursRate
    const rawTotalCents = foodSubtotalCents + serviceFeeCents + taxCents + extraHoursCents
    const grandTotalDollars = Math.ceil(rawTotalCents / 100)
    const meetsMinimum = rawTotalCents >= meta.minimumBookingFee

    if (!meetsMinimum) {
        return (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 space-y-3">
                <p className="font-extrabold text-amber-800 text-base">
                    Your estimate is below our {fmt(meta.minimumBookingFee)} minimum
                </p>
                <p className="text-sm text-amber-700">
                    Current estimate: {fmt(rawTotalCents)}. Increase your guest count, select add-ons, or add service hours to continue.
                </p>
            </div>
        )
    }

    return (
        <div className="space-y-4">
            <div className="bg-stone-50 rounded-xl border border-stone-200 p-4 space-y-0">
                <EstimateRow
                    label={`Food subtotal (${guests} × ${fmt(perPersonCents)}/person)`}
                    value={fmt(foodSubtotalCents)}
                />
                <EstimateRow label={`Service fee (${meta.serviceFee}%)`} value={fmt(serviceFeeCents)} />
                <EstimateRow label={`Sales tax (${meta.salesTax}%)`} value={fmt(taxCents)} />
                {values.additionalHours > 0 && (
                    <EstimateRow
                        label={`Extra hours (${values.additionalHours} × ${fmt(meta.additionalHoursRate)}/hr)`}
                        value={fmt(extraHoursCents)}
                    />
                )}
                <EstimateRow isTotal value={fmtWhole(grandTotalDollars)} label="" />
                <p className="text-xs text-stone-400 pt-3 leading-relaxed">
                    Final pricing confirmed at booking. {fmt(meta.dateHoldDeposit)} deposit required to hold your date; credited towards your final invoice.
                </p>
            </div>
            <FormModule.SubmitButton>Submit food truck request</FormModule.SubmitButton>
        </div>
    )
}

export default function FoodTruck() {

    return (
        <>
            <Title title={"Food Truck"}
                image={"/images/realLifeTruck.png"}
            />
            <GoogleMapsScript />
            <div className="w-full h-full space-y-8 p-6">


                <div className="w-[90vw] mx-auto space-y-4">
                    <p className="text-xs font-semibold uppercase tracking-widest text-stone-400">
                        By default, our truck includes
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="rounded-xl border border-stone-200 bg-white p-5 space-y-1.5">
                            <p className="font-bold text-stone-800">Gyros</p>
                            <p className="text-sm text-stone-500 leading-relaxed">
                                Hand-cut meat wrapped in hand-pressed golden pita, topped with vegetables and house-made YCG.
                            </p>
                        </div>
                        <div className="rounded-xl border border-stone-200 bg-white p-5 space-y-1.5">
                            <p className="font-bold text-stone-800">Bowls</p>
                            <p className="text-sm text-stone-500 leading-relaxed">
                                Served on a golden bed of seasoned rice pilaf. Same great flavors without the mess.
                            </p>
                        </div>
                        <div className="rounded-xl border border-stone-200 bg-white p-5 space-y-1.5">
                            <p className="font-bold text-stone-800">French Fries</p>
                            <p className="text-sm text-stone-500 leading-relaxed">
                                Crispy, golden, and crunchy. No Greek meal is complete without them.
                            </p>
                        </div>
                    </div>
                </div>



                <FoodTruckQuoteForm />

                <div className="w-[90vw] mx-auto overflow-hidden rounded-lg bg-zestia-red-500 flex flex-col md:flex-row">


                    <div className="flex flex-1 flex-col justify-center p-4 md:p-6">

                        <h1 className="text-2xl font-bold text-white">
                            Why was Zestia voted the best food truck in Metro Detroit?
                        </h1>

                        <p className="mt-3 text-lg text-white">
                            {`Offering the same deliciousness you love as our
                            three restaurants, there's no contest when it comes to
                            us versus the other guys. Hand-cut gyro, hand-pressed pitas and
                            house-made Greek sauces on the go? What's not to love?
                            `}
                        </p>
                    </div>

                </div>


            </div>

        </>
    )
}
