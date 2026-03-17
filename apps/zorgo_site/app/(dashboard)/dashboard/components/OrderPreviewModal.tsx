"use client";

import ModalBase from "@/components/ModalBase";
import { Order, OrderConfig, ReceiptConfigSchema } from "@zorgo";
import Receipt from "@zorgo/universal/components/Receipt";

interface OrderPreviewModalProps {
	order: Order;
}

export function OrderPreviewModal({ order }: OrderPreviewModalProps) {
	const config = ReceiptConfigSchema.parse({});
	const subtotal =
		order.subtotal ??
		order.charges.reduce((acc, charge) => acc + charge.subtotal, 0);
	const orderConfig = { ...order, subtotal } as OrderConfig;

	return (
		<ModalBase
			title="Order Preview"
			description="See what this order contained."
			saveLabel="Close"
			onSave={() => {}}>
			<Receipt order={orderConfig} config={config} />
		</ModalBase>
	);
}
