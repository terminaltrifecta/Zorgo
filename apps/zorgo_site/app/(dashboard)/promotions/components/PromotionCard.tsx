import { openPromotionModal } from "@/components/ModalMounter";
import { Button } from "@/components/ui/button";
import { Promotion } from "@zorgo/universal";
import { formatDate, formatRelative, parse } from "date-fns";
import React from "react";
import { renderDiscount } from "../utils";
import { twMerge } from "tailwind-merge";

export default function PromotionCard({ promotion }: { promotion: Promotion }) {
	const days = ["S", "M", "T", "W", "R", "F", "S"];

	return (
		<Button
			className="bg-gray-100 hover:bg-gray-200 transition p-4 grid grid-cols-1 sm:grid-cols-2 align-center justify-center h-full gap-2 text-left whitespace-normal"
			key={promotion.id}
			onClick={() => openPromotionModal(promotion.id)}
		>
			{/* left side */}
			<div className="flex flex-col gap-2 align-middle w-full min-w-0">
				<div className="flex flex-wrap items-center gap-2 min-w-0">
					<div className="text-2xl font-bold text-black break-words leading-tight min-w-0">
						{promotion.name}
					</div>

					{/* promo code */}
					{promotion.promo_code && (
						<div className="text-lg text-fontColor items-center flex break-all">
							{promotion.promo_code}
						</div>
					)}
				</div>

				{/* description */}
				{promotion.description && (
					<div className="text-fontColor break-words">
						{promotion.description}
					</div>
				)}

				{/* start date and end date */}
				{promotion.start_date && promotion.end_date && (
					<div className="text-fontColor break-words">
						{"From "}
						<strong>
							{formatRelative(promotion.start_date, new Date())}
						</strong>{" "}
						{" until "}
						<strong>{formatRelative(promotion.end_date, new Date())}</strong>
						{"."}
					</div>
				)}

				{/* when its active during the week */}
				{promotion.schedule_details_json?.days &&
					promotion.schedule_details_json.days.length > 0 && (
						<div className="flex gap-1">
							{days.map((day, index) => {
								const isActive =
									promotion.schedule_details_json.days?.includes(index);
								return (
									<div
										className={twMerge(
											"bg-zirple-200 text-white rounded-full w-6 h-4 flex items-center justify-center",
											isActive
												? "bg-zirple-200 text-white"
												: "bg-gray-200 text-fontColor"
										)}
										key={index}
									>
										{day}
									</div>
								);
							})}
						</div>
					)}

				{/* shows the times */}
				<div className="flex gap-2 flex-row flex-wrap">
					{promotion.schedule_details_json?.start_time && (
						<div className="text-fontColor break-words">
							{"From " +
								formatDate(
									parse(
										promotion.schedule_details_json.start_time,
										"HH:mm",
										new Date()
									),
									"h:mm a"
								)}
						</div>
					)}
					{promotion.schedule_details_json?.end_time && (
						<div className="text-fontColor break-words">
							{" until " +
								formatDate(
									parse(
										promotion.schedule_details_json.end_time,
										"HH:mm",
										new Date()
									),
									"h:mm a"
								)}
						</div>
					)}
				</div>
			</div>

			{/* right side (Discount & condition) */}
			<div className="flex flex-col gap-2 items-start sm:items-end w-full min-w-0">
				<div className="text-fontColor font-bold text-2xl">
					{renderDiscount(promotion)}
				</div>

				{/* minimum condition */}
				{promotion.min_purchase_amount && (
					<div className="text-fontColor break-words">
						For purchases over ${promotion.min_purchase_amount / 100}
					</div>
				)}
				<div className="text-fontColor break-words">{promotion.discount_target_type}</div>
			</div>
		</Button>
	);
}
