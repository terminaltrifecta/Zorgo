import React from "react";
import { Order } from "@zorgo/universal/interfaces";
import { cn } from "@/lib/utils";
import { formatRelative } from "date-fns";
import { Button } from "@headlessui/react";
import { EditPencil } from "iconoir-react";

export default function PastOrders({ orders }: { orders: Order[] }) {
	return (
		<div className="rounded-xl grid grid-cols-1">
			{orders.map((order, index) => (
				<div
					key={order.order_id}
					className={cn(
						"p-4 bg-card flex flex-row justify-between capitalize lg:px-12",
						index % 2 === 0 ? "bg-gray-200" : "bg-gray-100",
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

                    <Button className="relative right-4">
                        <EditPencil className="w-6 h-6" strokeWidth={2} />
                    </Button>
				</div>
			))}
		</div>
	);
}
