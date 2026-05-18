"use client";

import { PromoMessage, useModalStore } from "@zorgo";
import { format } from "date-fns";
import ModalBase from "@/components/ModalBase";

function renderStatus(message: PromoMessage) {
	switch (message.status) {
		case "ordered":
			if ((message.order_value ?? 0) > 0) {
				return `Ordered ($${((message.order_value ?? 0) / 100).toFixed(2)})`;
			}
			return "Abandoned Cart";
		case "clicked":
			return "Browsed Website";
		case "ignored":
			return "Ignored";
		case "error":
			return "Error Sending Message";
		default:
			return "Unknown";
	}
}

function DetailRow({ label, value }: { label: string; value: string }) {
	return (
		<div className="grid gap-1 rounded-xl bg-lighterBg/60 border border-white/10 p-4">
			<div className="text-white/50 text-sm">{label}</div>
			<div className="text-white text-base break-words">{value}</div>
		</div>
	);
}

export function PromoMessageModal({ message }: { message: PromoMessage }) {
	const close = useModalStore((state) => state.close);

	return (
		<ModalBase
			title="Message Details"
			description="Review delivery details and customer response for this Personal Marketer message."
			saveLabel="Close"
			onSave={close}
		>
			<div className="overflow-y-auto no-scrollbar flex flex-col gap-4 py-2">
				<DetailRow
					label="Customer"
					value={`${message.first_name} ${message.last_name}`}
				/>
				<DetailRow
					label="Sent At"
					value={
						message.date_sent_at
							? format(message.date_sent_at, "MM/dd/yyyy hh:mm a")
							: "Not sent"
					}
				/>
				<DetailRow label="Status" value={renderStatus(message)} />
				<DetailRow label="Message Type" value={message.promo_type.toUpperCase()} />
				<DetailRow label="Strategy" value={message.strategy_name} />
				<DetailRow
					label="Message Content"
					value={message.message_content?.trim() || "No message content available."}
				/>
			</div>
		</ModalBase>
	);
}
