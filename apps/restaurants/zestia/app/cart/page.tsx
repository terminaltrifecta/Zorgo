"use client";
import Title from "@/components/layout/Title"
import Mission from "@/components/Mission"
import { LocationStore } from "@zorgo/universal/store"
import { useRouter } from "next/navigation"
import { useCateringConfig, useMenu } from "@zorgo-website-core";
import { OrderItem, RuleSelection, Selection } from "@zorgo/universal/interfaces";

import { GYRO_BAR_BASE_ITEM_ID, GYRO_BAR_PRICE_CENTS, GYRO_BAR_ITEM_ID, GYRO_BAR_CATEGORY_ID } from "@zorgo-website-core/src/hooks/useMenu";

import { useCart } from "@zorgo-website-core";
import { CartPage } from "@zorgo-website-core";


import {
	DynamicFormShell,
	NameFields,
	PhoneField,
	Header,
	TextField,
	SectionLabel,
	DateTime,
	ConditionalRenderer,
	LocationField,
	DiscreteNumberField,
	ClickableField,
	SubmitButton,
	EmailField,
	PricePreview
} from "@zorgo-website-core/src/components/Form";



function CartForm() {
	const { cateringPerPersonItems, cateringAddOns, cateringRuleGroups } = useMenu()
	const { minimum_notice_hours } = useCateringConfig()

	const { items, getOrder, customer } = useCart()
	const router = useRouter()

	console.log("customer result:", customer)
	console.log("items result:", items)
	console.log("getOrder result:", getOrder())



	async function handleSubmit() {
		return
	}


	return (

		<DynamicFormShell onSubmit={handleSubmit} className="w-full bg-white rounded-xl border border-stone-200 p-6 md:p-10 space-y-10">


			<NameFields
				fieldClassName="form-input"
				fieldLabelClassName="form-default-label"
				fieldErrorClassName="form-error"
				firstNamePlaceholder="First name"
				lastNamePlaceholder="Last name"
				firstNameInitialValue={customer.first_name ?? ""}
				lastNameInitialValue={customer.last_name ?? ""}
			/>

			<PhoneField
				fieldClassName="form-input"
				fieldLabelClassName="form-default-label"
				fieldErrorClassName="form-error"
				disabled={false}
				initialValue={customer.phone ?? ""}
			/>

			<EmailField
				fieldClassName="form-input"
				fieldLabelClassName="form-default-label"
				fieldErrorClassName="form-error"
				disabled={false}
				placeholder="info@gozestia.com"
				initialValue={customer.email ?? ""}
			/>


			<DiscreteNumberField
				fieldId="guestCount"
				fieldClassName="form-input"
				fieldLabelClassName="form-default-label"
				fieldErrorClassName="form-error"
				disabled={false}
				initialValue={String(items[0]?.quantity ?? 0)}
			/>

			<ClickableField
				fieldId="fulfillmentOption"
				label="How would you like your order?"
				minSelections={1}
				maxSelections={1}
				required={true}
				fieldLabelClassName="form-default-label"
				optionActiveClassName="form-option-selected"
				optionActiveLabelClassName="form-option-selected-label"
				fieldErrorClassName="form-error"
				inputClassName="form-option-check"
				options={[
					{ label: "Pickup", value: "pickup", disabled: true },
				]}
				initialValue={["pickup"]}

			/>




			<ConditionalRenderer when={v => v.fulfillmentOption === "pickup"}>
				<DateTime
					dateLabel="Pickup Date"
					timeLabel="Pickup Time"
					fieldClassName="form-input"
					fieldLabelClassName="form-default-label"
					fieldErrorClassName="form-error"
					disabled={false}
					minimumNoticeHours={100}
					minDate={new Date()}

				/>



			</ConditionalRenderer>

			<ConditionalRenderer when={v => v.fulfillmentOption === "delivery"}>
				<DateTime
					dateLabel="Delivery Date"
					timeLabel="Delivery Time"
					fieldClassName="form-input"
					fieldLabelClassName="form-default-label"
					fieldErrorClassName="form-error"
					disabled={false}
					minimumNoticeHours={1000}
					minDate={new Date()}
				/>
			</ConditionalRenderer>


			<ConditionalRenderer when={v => v.fulfillmentOption === "delivery"}>
				<LocationField
					fieldClassName="form-input"
					showError={true}
					showLabel={true}
					fieldLabelClassName="form-default-label"
					fieldErrorClassName="form-error"
					disabled={false}
				/>

			</ConditionalRenderer>




			<TextField
				fieldId="notes"
				label="Comments"
				placeholder="Any specific requests?"
				fieldClassName="form-input"
				fieldLabelClassName="form-default-label"
				fieldErrorClassName="form-error"
				disabled={false}
				required={false}
				initialValue={getOrder().items[0]?.comments ?? ""}
			/>

			<SubmitButton
				label="Checkout"
				loadingLabel="Submitting..."
				className="
                    bg-zestia-red-500 text-white rounded-xl px-4 py-3 text-base font-semibold
                    hover:enabled:bg-zestia-red-600
                    disabled:bg-stone-300 disabled:text-stone-500 disabled:cursor-not-allowed
                    w-64 mx-auto
                    "
			/>


		</DynamicFormShell>


	)
}

function EmptyCart() {
	return (
		<div className="w-full bg-white rounded-xl border border-stone-200 p-6 md:p-10 space-y-10">
			<h2 className="text-2xl font-bold text-zestia-red-500">
				Your cart is empty!
			</h2>

		</div>
	)
}

export default function Cart() {
	const { items } = useCart()
	return (
		<>
			<Title title="Cart" image="/images/cart.png" />

			<div className="s min-h-screen w-[80%] mx-auto space-y-2">


				{items.length === 0 ? <EmptyCart /> : null}
				<CartForm />
			</div>
		</>
	)

}
