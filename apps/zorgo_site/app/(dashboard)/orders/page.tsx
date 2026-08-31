"use client";

import { useRouter } from "next/navigation";
import { LocationStore } from "@zorgo";
import { OrderTable } from "@zorgo/universal/components";

export default function OrdersPage() {
	const router = useRouter();
	const franchiseId = LocationStore((state) => state.franchiseId);

	return (
		<div className="w-full min-h-screen bg-primaryBg text-white px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-6">
			<div className="flex flex-col gap-2">
				<h1 className="text-3xl sm:text-4xl font-semibold tracking-tight">
					Orders
				</h1>
				<p className="text-white/60">
					Every order placed across your locations.
				</p>
			</div>

			<OrderTable
				franchiseId={franchiseId}
				onRowClick={(order) => router.push(`/order/${order.order_id}`)}
			/>
		</div>
	);
}
