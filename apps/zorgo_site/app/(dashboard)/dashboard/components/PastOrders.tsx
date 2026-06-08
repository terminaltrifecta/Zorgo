import React, { useState, useMemo } from "react";
import { Order, API_BASE_URL } from "@zorgo";
import { cn } from "@/lib/utils";
import { formatRelative } from "date-fns";
import { Menu, MenuButton, MenuItem, MenuItems } from "@headlessui/react";
import { EditPencil, NavArrowDown } from "iconoir-react";
import {
	openConfirmationModal,
	openOrderPreviewModal,
} from "@/components/ModalMounter";
import { getAuthHeaders } from "@zorgo/universal/utils/misc";

const PAGE_SIZE = 10;

const orderTotal = (o: Order) => o.charges.reduce((acc, c) => acc + c.total, 0);

function handleRefund(orderId: number) {
	openConfirmationModal({
		header: "Are you sure?",
		description:
			"This will refund all charges for this order. This action cannot be undone.",
		confirm: {
			text: "Yes, Refund",
			variant: "destructive",
			dismissMode: "close",
			handle: async () => {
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
			},
		},
		reject: {
			text: "Cancel",
			dismissMode: "close",
		},
	});
}

type SortDir = "asc" | "desc" | null;
const nextSort = (d: SortDir): SortDir =>
	d === null ? "asc" : d === "asc" ? "desc" : null;

export default function PastOrders({
	orders,
	dashboardDark,
}: {
	orders: Order[];
	/** Match overview / developer metrics dark shell. */
	dashboardDark?: boolean;
}) {
	const [search, setSearch] = useState("");
	const [sortDir, setSortDir] = useState<SortDir>(null);
	const [page, setPage] = useState(0);

	const filtered = useMemo(() => {
		let result = orders;
		if (search) {
			const q = search.toLowerCase();
			result = result.filter((o) =>
				`${o.customer.first_name} ${o.customer.last_name}`
					.toLowerCase()
					.includes(q),
			);
		}
		if (sortDir) {
			const dir = sortDir === "asc" ? 1 : -1;
			result = [...result].sort(
				(a, b) => dir * (orderTotal(a) - orderTotal(b)),
			);
		}
		return result;
	}, [orders, search, sortDir]);

	const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
	const safePage = Math.min(page, totalPages - 1);
	const paged = filtered.slice(
		safePage * PAGE_SIZE,
		(safePage + 1) * PAGE_SIZE,
	);

	const updateSearch = (v: string) => {
		setSearch(v);
		setPage(0);
	};
	const toggleSort = () => {
		setSortDir(nextSort(sortDir));
		setPage(0);
	};

	return (
		<div className="flex flex-col gap-3">
			{/* toolbar */}
			<div className="flex items-center gap-3">
				<input
					type="text"
					value={search}
					onChange={(e) => updateSearch(e.target.value)}
					placeholder="Search by name..."
					aria-label="Search orders by customer name"
					className="flex-1 rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/30 transition-colors"
				/>
				<button
					onClick={toggleSort}
					aria-label={`Sort by price${sortDir === "asc" ? ", ascending" : sortDir === "desc" ? ", descending" : ""}`}
					className={cn(
						"flex items-center gap-1 rounded-lg border px-3 py-2 text-sm text-foreground transition-colors shadow-sm",
						sortDir ? "border-primary/50 bg-primary/5" : "border-border bg-card hover:bg-muted/80",
					)}>
					Price
					<NavArrowDown
						className={cn(
							"w-4 h-4 transition-transform",
							sortDir === "asc" && "rotate-180",
							!sortDir && "opacity-30",
						)}
						strokeWidth={2}
					/>
				</button>
			</div>

			{/* order list */}
			{paged.length === 0 ? (
				<div
					className={cn(
						"flex items-center justify-center rounded-lg border py-12 text-sm",
						dashboardDark
							? "border-white/15 bg-white/[0.04] text-white/65"
							: "border-border bg-card text-muted-foreground",
					)}
				>
					{search
						? `No orders matching "${search}"`
						: "No orders yet for this period."}
				</div>
			) : (
				<div
					className={cn(
						"max-w-full overflow-x-auto rounded-lg border",
						dashboardDark ? "border-white/15" : "border-border",
					)}
				>
					<div className="grid grid-cols-1 min-w-0">
						{paged.map((order, index) => (
							<div
								key={order.order_id}
								className={cn(
									"px-4 py-3 sm:py-4 flex flex-row items-center gap-2 sm:gap-3 capitalize lg:px-12 min-w-0",
									dashboardDark
										? cn(
												"text-white",
												index % 2 === 0
													? "bg-white/[0.04]"
													: "bg-white/[0.02]",
											)
										: cn(
												"text-foreground",
												index % 2 === 0
													? "bg-card"
													: "bg-muted/30",
											),
								)}
							>
								<span className="min-w-0 flex-shrink-0 text-left font-semibold tabular-nums">
									${(orderTotal(order) / 100).toFixed(2)}
								</span>

								<span className="min-w-0 flex-1 truncate text-left">
									{order.customer.first_name} {order.customer.last_name}
								</span>

								<span
									className={cn(
										"hidden sm:inline min-w-0 flex-shrink-0 text-left text-sm",
										dashboardDark
											? "text-white/55"
											: "text-muted-foreground",
									)}
								>
									{formatRelative(order.time_placed, new Date())}
								</span>

								<Menu>
									<MenuButton
										aria-label={`Actions for order by ${order.customer.first_name} ${order.customer.last_name}`}
										className={cn(
											"p-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 transition-colors",
											dashboardDark
												? "hover:bg-white/10 text-white"
												: "hover:bg-muted",
										)}
									>
										<EditPencil
											className="w-5 h-5"
											strokeWidth={2}
										/>
									</MenuButton>
									<MenuItems
										anchor="bottom end"
										transition
										className={cn(
											"z-50 mt-1 w-48 rounded-lg shadow overflow-hidden transition duration-100 ease-out data-[closed]:opacity-0 data-[closed]:scale-95",
											dashboardDark
												? "bg-[#1a1a1e] border border-white/15"
												: "bg-card border border-border",
										)}
									>
										<MenuItem>
											<button
												onClick={() => openOrderPreviewModal(order)}
												className={cn(
													"w-full text-left px-4 py-2.5 text-sm transition-colors",
													dashboardDark
														? "text-white data-[focus]:bg-white/10"
														: "text-foreground data-[focus]:bg-muted",
												)}
											>
												View Order Details
											</button>
										</MenuItem>
										<MenuItem>
											<button
												onClick={() => handleRefund(order.order_id)}
												className="w-full text-left px-4 py-2.5 text-sm text-destructive data-[focus]:bg-destructive/10 transition-colors">
												Refund Order
											</button>
										</MenuItem>
									</MenuItems>
								</Menu>
							</div>
						))}
					</div>
				</div>
			)}

			{/* pagination */}
			{totalPages > 1 && (
				<div
					className={cn(
						"flex items-center justify-center gap-4 text-sm",
						dashboardDark ? "text-white/65" : "text-muted-foreground",
					)}
				>
					<button
						onClick={() => setPage(safePage - 1)}
						disabled={safePage === 0}
						className={cn(
							"px-3 py-1 rounded-lg disabled:opacity-30 transition-colors",
							dashboardDark
								? "hover:bg-white/10 text-white/90"
								: "hover:bg-muted",
						)}
					>
						Previous
					</button>
					<span>
						Page {safePage + 1} of {totalPages}
					</span>
					<button
						onClick={() => setPage(safePage + 1)}
						disabled={safePage >= totalPages - 1}
						className={cn(
							"px-3 py-1 rounded-lg disabled:opacity-30 transition-colors",
							dashboardDark
								? "hover:bg-white/10 text-white/90"
								: "hover:bg-muted",
						)}
					>
						Next
					</button>
				</div>
			)}
		</div>
	);
}
