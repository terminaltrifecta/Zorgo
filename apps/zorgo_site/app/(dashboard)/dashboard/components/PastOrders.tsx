import React from "react";
import { Order, API_BASE_URL } from "@zorgo";
import { cn } from "@/lib/utils";
import { formatRelative } from "date-fns";
import { Menu, MenuButton, MenuItem, MenuItems } from "@headlessui/react";
import { EditPencil } from "iconoir-react";
import { openConfirmationModal } from "@/components/ModalMounter";
import { getAuthHeaders } from "@zorgo/universal/utils/misc";
import { useModalStore } from "@zorgo";

function handleRefund(orderId: number) {
	openConfirmationModal({
		title: "Are you sure?",
		description:
			"This will refund all charges for this order. This action cannot be undone.",
		confirmLabel: "Yes, Refund",
		onConfirm: async () => {
			const headers = await getAuthHeaders();
			const res = await fetch(`${API_BASE_URL}/refund`, {
				method: "POST",
				headers,
				body: JSON.stringify({ orderId }),
			});
			if (!res.ok) {
				const err = await res.json();
				throw new Error(err.error || `Refund failed: ${res.status}`);
			}
			useModalStore.getState().close();
		},
	});
}

export default function PastOrders({ orders }: { orders: Order[] }) {
	return (
		<div className="rounded-xl grid grid-cols-1">
			{orders.map((order, index) => (
				<div
					key={order.order_id}
					className={cn(
						"p-4 bg-card flex flex-row justify-between items-center capitalize lg:px-12",
						index % 2 === 0 ? "bg-gray-100" : "bg-gray-50",
						index === 0 && "rounded-t-xl",
						index === orders.length - 1 && "rounded-b-xl",
					)}>
					<h2 className="font-bold">
						$
						{(
							order.charges.reduce((acc, charge) => acc + charge.total, 0) / 100
						).toFixed(2)}
					</h2>

					<h2 className="">
						{order.customer.first_name} {order.customer.last_name}
					</h2>

					<h2 className="">{formatRelative(order.time_placed, new Date())}</h2>

					<Menu>
						<MenuButton className="relative right-4 p-1 rounded-lg hover:bg-black/5 transition-colors">
							<EditPencil className="w-6 h-6" strokeWidth={2} />
						</MenuButton>
						<MenuItems
							anchor="bottom end"
							transition
							className="z-50 mt-1 w-48 rounded-xl bg-white shadow-lg border border-gray-200 overflow-hidden transition duration-100 ease-out data-[closed]:opacity-0 data-[closed]:scale-95">
							<MenuItem>
								<button className="w-full text-left px-4 py-2.5 text-sm text-gray-700 data-[focus]:bg-gray-100 transition-colors">
									View Order Details
								</button>
							</MenuItem>
							<MenuItem>
								<button
									onClick={() => handleRefund(order.order_id)}
									className="w-full text-left px-4 py-2.5 text-sm text-red-600 data-[focus]:bg-red-50 transition-colors">
									Refund Order
								</button>
							</MenuItem>
						</MenuItems>
					</Menu>
				</div>
			))}
		</div>
	);
}
