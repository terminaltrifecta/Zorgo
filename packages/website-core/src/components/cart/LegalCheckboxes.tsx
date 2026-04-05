"use client";

import React from "react";
import { useCart } from "../../hooks/useCart";

const TERMS_URL = "/terms";
const PRIVACY_URL = "/privacy";

export interface LegalCheckboxesProps {
	tosChecked: boolean;
	onTosChange: (checked: boolean) => void;
}

export function LegalCheckboxes({ tosChecked, onTosChange }: LegalCheckboxesProps) {
	const { getOrder, setCustomer } = useCart();
	const order = getOrder();
	const customer = order.customer;
	const allowMarketing = customer.allow_marketing === true;

	return (
		<>
			<div className="flex items-start gap-3 px-1 py-2 min-h-[44px]">
				<input
					type="checkbox"
					id="tos-agreement"
					checked={tosChecked}
					onChange={(e) => onTosChange(e.target.checked)}
					className="mt-0.5 h-6 w-6 shrink-0 rounded border-slate-300 text-red-600 focus:ring-red-500"
					required
				/>
				<label
					htmlFor="tos-agreement"
					className="text-sm text-slate-600 leading-snug pt-0.5"
				>
					<strong>
						I agree to the{" "}
						<a
							href={TERMS_URL}
							target="_blank"
							rel="noopener noreferrer"
							className="underline"
						>
							Terms of Service
						</a>{" "}
						and{" "}
						<a
							href={PRIVACY_URL}
							target="_blank"
							rel="noopener noreferrer"
							className="underline"
						>
							Privacy Policy
						</a>
					</strong>{" "}
					(required to place an order)
				</label>
			</div>

			<div className="flex items-start gap-3 px-1 py-2 min-h-[44px]">
				<input
					type="checkbox"
					id="sms-consent"
					checked={allowMarketing}
					onChange={(e) => {
						const checked = e.target.checked;
						setCustomer({ ...customer, allow_marketing: checked });
					}}
					className="mt-0.5 h-6 w-6 shrink-0 rounded border-slate-300 text-red-600 focus:ring-red-500"
				/>
				<label
					htmlFor="sms-consent"
					className="text-sm text-slate-600 leading-snug pt-0.5"
				>
					<em>(Optional)</em> Check this to receive promotions and special
					offers via text message.{" "}
					<a
						href={`${TERMS_URL}#sms-consent`}
						target="_blank"
						rel="noopener noreferrer"
						className="underline text-xs"
					>
						View details
					</a>
				</label>
			</div>
		</>
	);
}
