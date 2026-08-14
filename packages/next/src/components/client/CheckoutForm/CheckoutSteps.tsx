"use client";

import { cn } from "../ItemForm/classes";
import { CHECKOUT_FORM_SLOTS, type CheckoutFormSlots } from "./classes";

/** Numbered progress header shown above each step. */
export function CheckoutSteps({
	current,
	labels = ["Your details", "Payment"],
	slots = CHECKOUT_FORM_SLOTS,
}: {
	current: number;
	labels?: string[];
	slots?: CheckoutFormSlots;
}) {
	return (
		<div className={slots.steps}>
			{labels.map((label, i) => {
				const n = i + 1;
				const active = n <= current;
				return (
					<div key={label} className="contents">
						<div className="flex items-center gap-2">
							<div
								className={cn(
									slots.stepBadge,
									active
										? slots.stepBadgeActive
										: slots.stepBadgeInactive,
								)}
							>
								{n}
							</div>
							<p
								className={cn(
									slots.stepLabel,
									active
										? slots.stepLabelActive
										: slots.stepLabelInactive,
								)}
							>
								{label}
							</p>
						</div>
						{i < labels.length - 1 && (
							<div
								className={cn(
									slots.stepDivider,
									current > n
										? slots.stepDividerActive
										: slots.stepDividerInactive,
								)}
							/>
						)}
					</div>
				);
			})}
		</div>
	);
}
