import React from "react";
import { Document, Page, Text, View, StyleSheet, renderToBuffer } from "@react-pdf/renderer";
import { format } from "date-fns";
import type { Franchise, Order, OrderComponent } from "../universal";

// NOTE: This file uses React.createElement instead of JSX to avoid requiring
// a JSX-aware tsconfig in backend consumers. kcjayd: convert to JSX during the
// polish pass (add "jsx": "react-jsx" to the consuming tsconfig and rename to .tsx).

const styles = StyleSheet.create({
	page: { padding: 40, fontSize: 11, fontFamily: "Helvetica", color: "#111" },
	title: { fontSize: 18, marginBottom: 4 },
	subtitle: { fontSize: 12, color: "#777", marginBottom: 24 },
	section: { marginBottom: 16 },
	sectionTitle: {
		fontSize: 11,
		fontFamily: "Helvetica-Bold",
		marginBottom: 6,
		paddingBottom: 3,
		borderBottomWidth: 1,
		borderBottomColor: "#e0e0e0",
	},
	row: { flexDirection: "row", justifyContent: "space-between", marginBottom: 3 },
	label: { color: "#555" },
	totalRow: {
		flexDirection: "row",
		justifyContent: "space-between",
		marginTop: 6,
		paddingTop: 4,
		borderTopWidth: 1,
		borderTopColor: "#ccc",
	},
	totalText: { fontFamily: "Helvetica-Bold", fontSize: 12 },
});

function fmtCents(cents: number): string {
	return `$${(cents / 100).toFixed(2)}`;
}

const r = React.createElement;

interface Props {
	order: Order;
	franchise: Franchise;
	components: OrderComponent[];
}

function CateringOrderDocument({ order, franchise, components }: Props) {
	const { customer, order_id, time_requested, delivery_address, subtotal, service_fee, tax, total } = order;
	const guestCount = order.items
		.filter((i) => i.per_person && i.status !== "removed")
		.reduce((sum, i) => sum + i.quantity, 0);

	return r(Document, null,
		r(Page, { size: "A4", style: styles.page },
			r(Text, { style: styles.title }, "Catering Order Brief"),
			r(Text, { style: styles.subtitle }, `${franchise.name} · #CAT-${order_id}`),

			r(View, { style: styles.section },
				r(Text, { style: styles.sectionTitle }, "Customer"),
				r(View, { style: styles.row },
					r(Text, { style: styles.label }, "Name"),
					r(Text, null, `${customer.first_name}${customer.last_name ? ` ${customer.last_name}` : ""}`),
				),
				customer.email
					? r(View, { style: styles.row },
						r(Text, { style: styles.label }, "Email"),
						r(Text, null, customer.email),
					)
					: null,
				r(View, { style: styles.row },
					r(Text, { style: styles.label }, "Phone"),
					r(Text, null, customer.phone),
				),
			),

			r(View, { style: styles.section },
				r(Text, { style: styles.sectionTitle }, "Event Details"),
				time_requested
					? r(View, null,
						r(View, { style: styles.row },
							r(Text, { style: styles.label }, "Date"),
							r(Text, null, format(new Date(time_requested * 1000), "MMMM d, yyyy")),
						),
						r(View, { style: styles.row },
							r(Text, { style: styles.label }, "Time"),
							r(Text, null, format(new Date(time_requested * 1000), "h:mm a")),
						),
					)
					: null,
				guestCount > 0
					? r(View, { style: styles.row },
						r(Text, { style: styles.label }, "Headcount"),
						r(Text, null, `${guestCount} guests`),
					)
					: null,
				delivery_address
					? r(View, { style: styles.row },
						r(Text, { style: styles.label }, "Delivery To"),
						r(Text, null, delivery_address),
					)
					: null,
			),

			r(View, { style: styles.section },
				r(Text, { style: styles.sectionTitle }, "Components"),
				...components.map((c) =>
					r(View, { key: String(c.id), style: styles.row },
						r(Text, { style: styles.label }, c.name),
						r(Text, null, `${c.quantity_servings} servings`),
					),
				),
			),

			(subtotal != null || tax != null || total != null)
				? r(View, { style: styles.section },
					r(Text, { style: styles.sectionTitle }, "Pricing"),
					subtotal != null
						? r(View, { style: styles.row },
							r(Text, { style: styles.label }, "Subtotal"),
							r(Text, null, fmtCents(subtotal)),
						)
						: null,
					service_fee != null
						? r(View, { style: styles.row },
							r(Text, { style: styles.label }, "Service Fee"),
							r(Text, null, fmtCents(service_fee)),
						)
						: null,
					tax != null
						? r(View, { style: styles.row },
							r(Text, { style: styles.label }, "Sales Tax"),
							r(Text, null, fmtCents(tax)),
						)
						: null,
					total != null
						? r(View, { style: styles.totalRow },
							r(Text, { style: styles.totalText }, "Total"),
							r(Text, { style: styles.totalText }, fmtCents(total)),
						)
						: null,
				)
				: null,
		),
	);
}

export async function generateCateringOrderPdf(
	order: Order,
	franchise: Franchise,
	components: OrderComponent[],
): Promise<Buffer> {
	return renderToBuffer(r(CateringOrderDocument, { order, franchise, components }) as any);
}
