"use client";

import { Button } from "@headlessui/react";
import { twMerge } from "tailwind-merge";
import {
	Receipt,
	ReceiptStore,
	LocationStore,
	ReceiptConfig,
	ReceiptConfigSchema,
	OrderSchema,
	ReceiptType,
} from "@zorgo";
import { ChevronDown, Receipt as ReceiptIcon, Save } from "lucide-react";
import testOrderData from "@zorgo/universal/utils/testOrder.json";

const testOrder = OrderSchema.parse(testOrderData);
import ToggleRow from "../../../components/ToggleRow";
import { Receipt as ReceiptComponent } from "@zorgo/universal/components";

const DEFAULT_SIGNATURE_AGREEMENT =
	"I agree to pay the above amount per the cardholder and/or merchant agreement";

export default function ReceiptsPage() {
	const franchiseId = LocationStore((state) => state.franchiseId);
	const activeReceipt = ReceiptStore((state) => state.activeReceipt);
	const receiptConfig = activeReceipt?.config;
	const receiptType = ReceiptStore((state) => state.receiptType);
	const setReceipt = ReceiptStore((state) => state.setActiveReceipt);
	const setReceiptType = ReceiptStore((state) => state.setReceiptType);
	const saveReceipt = ReceiptStore((state) => state.saveReceipt);

	if (!franchiseId || !receiptConfig) {
		return (
			<div className="min-h-screen bg-primaryBg text-white flex items-center justify-center p-6">
				<div className="animate-pulse text-white/60">
					Loading receipt configuration...
				</div>
			</div>
		);
	}

	return (
		<div className="w-full min-h-screen bg-primaryBg text-white px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-16">
			{/* Header */}
			<div className="flex justify-between flex-col lg:flex-row gap-4">
				<div className="flex flex-col gap-2">
					<h1 className="text-3xl sm:text-4xl font-semibold tracking-tight flex items-center gap-3">
						<ReceiptIcon className="w-8 h-8 sm:w-10 sm:h-10 text-white/80" />
						Customize Receipts
					</h1>
					<p className="text-white/60">
						Configure kitchen, customer, and merchant receipts. The preview
						stays light so it reflects printed output.
					</p>
				</div>

				<div className="flex flex-col sm:flex-row gap-3 sm:items-center">
					{/* Receipt Type Dropdown */}
					<div className="relative w-full sm:w-auto">
						<select
							value={receiptType}
							onChange={(e) =>
								setReceiptType(e.target.value as Receipt["type"])
							}
							className="w-full sm:w-auto capitalize appearance-none rounded-full border border-faintWhite bg-primaryBg px-5 py-3 pr-10 font-semibold shadow-lg cursor-pointer outline-none transition-colors hover:border-white/70 focus:border-white/70"
						>
							{ReceiptType.options.map((type, index) => (
								<option key={index + type} value={type} className="capitalize">
									{type}
								</option>
							))}
						</select>
						<ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-white/70 pointer-events-none" />
					</div>

					{/* Save Button */}
					<Button
						onClick={() => saveReceipt()}
						className="w-full sm:w-auto flex items-center justify-center gap-2 rounded-full bg-white text-primaryBg px-5 py-3 font-semibold shadow-lg transition-all hover:opacity-90"
					>
						<Save className="w-5 h-5" />
						Save
					</Button>
				</div>
			</div>

			{/* Two Column Layout */}
			<div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
				{/* Left Column - Settings */}
				<div className="flex flex-col gap-6">
					{/* General Section */}
					<section className="flex flex-col gap-5 rounded-2xl border border-white/10 bg-darkerBg/40 p-6 sm:p-8">
						<h2 className="text-xl sm:text-2xl font-semibold tracking-tight">
							General
						</h2>

						{/* Font Family */}
						<div className="flex flex-col gap-2">
							<label className="text-sm font-medium text-white/60">
								Font Family
							</label>
							<div className="relative">
								<select
									value={receiptConfig.global.font_family}
									onChange={(e) =>
										setReceipt({
											...receiptConfig,
											global: {
												...receiptConfig.global,
												font_family: e.target
													.value as ReceiptConfig["global"]["font_family"],
											},
										})
									}
									className="w-full appearance-none rounded-xl bg-lighterBg border-2 border-transparent px-4 py-3 pr-10 text-white outline-none focus:border-faintWhite transition-colors"
								>
									<option value="sans-serif">Sans Serif</option>
									<option value="serif">Serif</option>
									<option value="monospace">Monospace</option>
								</select>
								<ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-white/40 pointer-events-none" />
							</div>
						</div>

						{/* Font Size - Horizontal Options */}
						<div className="flex flex-col gap-2">
							<label className="text-sm font-medium text-white/60">
								Font Size
							</label>
							<div className="flex rounded-xl p-1 border border-white/10 bg-primaryBg/40">
								{(["small", "medium", "large"] as const).map((size) => (
									<button
										key={size}
										onClick={() =>
											setReceipt({
												...receiptConfig,
												global: {
													...receiptConfig.global,
													base_font_size: size,
												},
											})
										}
										className={twMerge(
											"flex-1 px-4 py-2 text-sm font-semibold rounded-lg transition-colors capitalize",
											receiptConfig.global.base_font_size === size
												? "bg-white text-primaryBg shadow-lg"
												: "text-white/70 hover:text-white hover:bg-white/10",
										)}>
										{size}
									</button>
								))}
							</div>
						</div>

						{/* Text Alignment - Horizontal Options */}
						<div className="flex flex-col gap-2">
							<label className="text-sm font-medium text-white/60">
								Text Alignment
							</label>
							<div className="flex rounded-xl p-1 border border-white/10 bg-primaryBg/40">
								{(["left", "center"] as const).map((align) => (
									<button
										key={align}
										onClick={() =>
											setReceipt({
												...receiptConfig,
												global: {
													...receiptConfig.global,
													text_alignment: align,
												},
											})
										}
										className={twMerge(
											"flex-1 px-4 py-2 text-sm font-semibold rounded-lg transition-colors capitalize",
											receiptConfig.global.text_alignment === align
												? "bg-white text-primaryBg shadow-lg"
												: "text-white/70 hover:text-white hover:bg-white/10",
										)}>
										{align}
									</button>
								))}
							</div>
						</div>
					</section>

					{/* Header Section */}
					<section className="flex flex-col gap-5 rounded-2xl border border-white/10 bg-darkerBg/40 p-6 sm:p-8">
						<h2 className="text-xl sm:text-2xl font-semibold tracking-tight">
							Header
						</h2>
						<ToggleRow
							label="Show Logo"
							checked={receiptConfig.header.show_logo}
							onChange={(value) =>
								setReceipt({
									...receiptConfig,
									header: { ...receiptConfig.header, show_logo: value },
								})
							}
						/>
						<ToggleRow
							label="Show customer info"
							checked={receiptConfig.header.show_customer_name}
							onChange={(value) =>
								setReceipt({
									...receiptConfig,
									header: {
										...receiptConfig.header,
										show_customer_name: value,
									},
								})
							}
						/>

						<ToggleRow
							label="Show time info"
							checked={receiptConfig.header.show_time_info}
							onChange={(value) =>
								setReceipt({
									...receiptConfig,
									header: {
										...receiptConfig.header,
										show_time_info: value,
									},
								})
							}
						/>
						<ToggleRow
							label="Show Order Number"
							checked={receiptConfig.header.show_order_number}
							onChange={(value) =>
								setReceipt({
									...receiptConfig,
									header: { ...receiptConfig.header, show_order_number: value },
								})
							}
						/>
					</section>

					{/* Body Section */}
					<section className="flex flex-col gap-5 rounded-2xl border border-white/10 bg-darkerBg/40 p-6 sm:p-8">
						<h2 className="text-xl sm:text-2xl font-semibold tracking-tight">
							Body
						</h2>
						<ToggleRow
							label="Show Modifiers"
							checked={receiptConfig.body.show_modifiers}
							onChange={(value) =>
								setReceipt({
									...receiptConfig,
									body: { ...receiptConfig.body, show_modifiers: value },
								})
							}
						/>
						<ToggleRow
							label="Show Item Notes"
							checked={receiptConfig.body.show_item_notes}
							onChange={(value) =>
								setReceipt({
									...receiptConfig,
									body: { ...receiptConfig.body, show_item_notes: value },
								})
							}
						/>
						<ToggleRow
							label="Show Prices"
							checked={receiptConfig.body.show_prices}
							onChange={(value) =>
								setReceipt({
									...receiptConfig,
									body: { ...receiptConfig.body, show_prices: value },
								})
							}
						/>
						<ToggleRow
							label="Compact View"
							checked={receiptConfig.body.compact_view}
							onChange={(value) =>
								setReceipt({
									...receiptConfig,
									body: { ...receiptConfig.body, compact_view: value },
								})
							}
						/>
					</section>

					{/* Footer Section */}
					<section className="flex flex-col gap-5 rounded-2xl border border-white/10 bg-darkerBg/40 p-6 sm:p-8">
						<h2 className="text-xl sm:text-2xl font-semibold tracking-tight">
							Footer
						</h2>
						<ToggleRow
							label="Show Tax Breakdown"
							checked={receiptConfig.footer.show_tax_breakdown}
							onChange={(value) =>
								setReceipt({
									...receiptConfig,
									footer: {
										...receiptConfig.footer,
										show_tax_breakdown: value,
									},
								})
							}
						/>
						<ToggleRow
							label="Show subtotal"
							checked={receiptConfig.footer.show_subtotal}
							onChange={(value) =>
								setReceipt({
									...receiptConfig,
									footer: {
										...receiptConfig.footer,
										show_subtotal: value,
									},
								})
							}
						/>
						<ToggleRow
							label="Show tax line"
							checked={receiptConfig.footer.show_tax}
							onChange={(value) =>
								setReceipt({
									...receiptConfig,
									footer: {
										...receiptConfig.footer,
										show_tax: value,
									},
								})
							}
						/>
						<ToggleRow
							label="Show service fee"
							checked={receiptConfig.footer.show_service_fee}
							onChange={(value) =>
								setReceipt({
									...receiptConfig,
									footer: {
										...receiptConfig.footer,
										show_service_fee: value,
									},
								})
							}
						/>
						<ToggleRow
							label="Show tip line"
							checked={receiptConfig.footer.show_tip}
							onChange={(value) =>
								setReceipt({
									...receiptConfig,
									footer: {
										...receiptConfig.footer,
										show_tip: value,
									},
								})
							}
						/>
						<ToggleRow
							label="Show suggested tips"
							checked={receiptConfig.footer.show_suggested_tips}
							onChange={(value) =>
								setReceipt({
									...receiptConfig,
									footer: {
										...receiptConfig.footer,
										show_suggested_tips: value,
									},
								})
							}
						/>
						<ToggleRow
							label="Customer signature block (tip choices, write-in total, agreement)"
							checked={Boolean(receiptConfig.footer.show_customer_signature)}
							onChange={(value) =>
								setReceipt({
									...receiptConfig,
									footer: {
										...receiptConfig.footer,
										show_customer_signature: value,
									},
								})
							}
						/>
						<ToggleRow
							label="Show total line"
							checked={receiptConfig.footer.show_grand_total}
							onChange={(value) =>
								setReceipt({
									...receiptConfig,
									footer: {
										...receiptConfig.footer,
										show_grand_total: value,
									},
								})
							}
						/>
						<div className="flex flex-col gap-2">
							<label className="text-sm font-medium text-white/60">
								Signature agreement text
							</label>
							<textarea
								value={
									receiptConfig.footer.customer_signature_agreement ??
									DEFAULT_SIGNATURE_AGREEMENT
								}
								onChange={(e) =>
									setReceipt({
										...receiptConfig,
										footer: {
											...receiptConfig.footer,
											customer_signature_agreement: e.target.value.slice(
												0,
												300,
											),
										},
									})
								}
								placeholder="Shown above the signature line when the customer signature block is enabled."
								maxLength={300}
								rows={3}
								className="w-full rounded-xl bg-lighterBg border-2 border-transparent px-4 py-3 text-white placeholder:text-white/40 resize-none outline-none focus:border-faintWhite transition-colors"
							/>
							<span className="text-xs text-white/40 font-semibold">
								{(receiptConfig.footer.customer_signature_agreement ??
									DEFAULT_SIGNATURE_AGREEMENT
								).length}
								/300
							</span>
						</div>
						<div className="flex flex-col gap-2">
							<label className="text-sm font-medium text-white/60">
								Total line label
							</label>
							<input
								type="text"
								value={receiptConfig.footer.total_line_label}
								onChange={(e) =>
									setReceipt({
										...receiptConfig,
										footer: {
											...receiptConfig.footer,
											total_line_label: e.target.value.slice(0, 24),
										},
									})
								}
								maxLength={24}
								className="w-full rounded-xl bg-lighterBg border-2 border-transparent px-4 py-3 text-white outline-none focus:border-faintWhite transition-colors"
							/>
						</div>
						<div className="flex flex-col gap-2">
							<label className="text-sm font-medium text-white/60">
								Custom Message
							</label>
							<textarea
								value={receiptConfig.footer.custom_message}
								onChange={(e) =>
									setReceipt({
										...receiptConfig,
										footer: {
											...receiptConfig.footer,
											custom_message: e.target.value,
										},
									})
								}
								placeholder="Enter a custom message for receipts..."
								maxLength={200}
								rows={3}
								className="w-full rounded-xl bg-lighterBg border-2 border-transparent px-4 py-3 text-white placeholder:text-white/40 resize-none outline-none focus:border-faintWhite transition-colors"
							/>
							<span className="text-xs text-white/40 font-semibold">
								{receiptConfig.footer.custom_message.length}/200
							</span>
						</div>
					</section>
				</div>

				{/* Right Column - Preview */}
				<div className="flex flex-col gap-4">
					<h2 className="text-xl sm:text-2xl font-semibold tracking-tight">
						Preview
					</h2>

					<div className="flex justify-start">
						<div className="w-full max-w-md flex-1 rounded-2xl border border-faintWhite bg-white text-black shadow-xl p-6">
							<ReceiptComponent
								order={testOrder}
								config={ReceiptConfigSchema.parse(receiptConfig)}
							/>
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}
