import React from "react";
import { Document, Page, Text, View, StyleSheet, renderToBuffer } from "@react-pdf/renderer";
import { format } from "date-fns";
import type { Franchise, Order, OrderComponent } from "../universal";
import { formatPhone, formatPrice, getComponentDisplayQuantity } from "../universal";

const dividerColors = {
	gray: "#e0e0e0",
	red: "#E97132",
	blue: "#4FB4E2"
} as const;



const styles = StyleSheet.create({
	page: { padding: 40, fontSize: 11, fontFamily: "Helvetica", color: "#111" },
	title: {
		fontSize: 18,
		marginBottom: 4,
		textTransform: "uppercase",
		fontWeight: "bold",
		textAlign: "center"
	},
	subtitle: {
		fontSize: 12,
		color: "#777",
		marginBottom: 24,
		textTransform: "uppercase",
		fontWeight: "semibold",
		textAlign: "center"
	},
	section: { marginBottom: 16 },
	sectionTitle: {
		fontSize: 11,
		fontFamily: "Helvetica-Bold",
		marginBottom: 6,
		paddingBottom: 3,
		borderBottomWidth: 1,
		borderBottomColor: "#e0e0e0",
	},
	row: {
		flexDirection: "row",
		justifyContent: "space-between",
		marginBottom: 3,
	},
	column: {
		flexDirection: "column",
		marginBottom: 3,
	},
	label: { color: "#555", fontWeight: "semibold" },
	selectionGroupName: {
		fontSize: 9,
		fontFamily: "Helvetica-Bold",
		color: "#888",
		marginTop: 4,
		marginBottom: 1
	},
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

interface Props {
	showPrices: boolean;
	order: Order;
	franchise: Franchise;
	components: OrderComponent[];
}


function Divider({
	children,
	border = true,
	borderColor = "gray",
	direction = "row",
}: {
	children: React.ReactNode
	border?: boolean
	borderColor?: keyof typeof dividerColors
	direction?: "row" | "column"
}) {
	return (
		<View style={[
			direction === "row" ? styles.row : styles.column,
			border ? { borderBottomWidth: 2, borderBottomColor: dividerColors[borderColor] } : { borderBottomWidth: 0 },
		]}>
			{children}
		</View>
	)
}
export function CateringOrderDocument({
	order,
	franchise,
	components,
	showPrices = false
}: Props
) {
	const { customer, order_id, time_requested, delivery_address, subtotal, service_fee, tax, total } = order;
	const guestCount = order.items
		.filter((i) => i.per_person && i.status !== "removed")
		.reduce((sum, i) => sum + i.quantity, 0);

	// Aggregate selection quantities across all items: item.quantity × selection.quantity
	const selectionTotals = new Map<string, Map<string, number>>();
	for (const item of order.items.filter((i) => i.status !== "removed")) {
		for (const group of item.selections ?? []) {
			if (!selectionTotals.has(group.group_name ?? "")) {
				selectionTotals.set(group.group_name ?? "", new Map());
			}
			const groupMap = selectionTotals.get(group.group_name ?? "")!;
			for (const sel of group.selections.filter((s) => s.status !== "removed")) {
				groupMap.set(sel.name, (groupMap.get(sel.name) ?? 0) + item.quantity * sel.quantity);
			}
		}
	}

	return (
		<Document>
			<Page size="A4" style={styles.page}>
				<Text style={styles.title}>Catering Order Brief</Text>
				<Text style={styles.subtitle}>{franchise.name} · #{order_id}</Text>

				<View style={styles.section}>
					<Text style={styles.sectionTitle}>Event Details</Text>
					<Divider borderColor="red">
						<Text style={styles.label}>Name</Text>
						<Text>{customer.first_name} {customer.last_name}</Text>
					</Divider>


					<Divider borderColor="red">
						<Text style={styles.label}>Email</Text>
						<Text>{customer.email}</Text>
					</Divider>


					<Divider borderColor="red">
						<Text style={styles.label}>Phone</Text>
						<Text>{formatPhone(customer.phone.replace(/\D/g, ""))}</Text>
					</Divider>

					<Divider borderColor="red">
						<Text style={styles.label}>Pickup Date</Text>
						<Text>{format(new Date(time_requested!), "MMMM d, yyyy")}</Text>

					</Divider>

					<Divider borderColor="red">
						<Text style={styles.label}>Pickup Time</Text>
						<Text>{format(new Date(time_requested!), "h:mm a")}</Text>
					</Divider>

					<Divider borderColor="red">
						<Text style={styles.label}>Do you need utensils?</Text>
						{/*checkbox here */}
					</Divider>

				</View>


				<View style={styles.section}>
					<Text style={styles.sectionTitle}>Order Details</Text>
					<Divider borderColor="blue">
						{order.items
							.filter((item) => item.status !== "removed")
							.map((item) => (
								<View key={String(item.order_item_id ?? item.item_id)} style={styles.row}>
									<Text style={styles.label}>{item.quantity} x {item.name}</Text>
								</View>
							))}
					</Divider>
				</View>

				{selectionTotals.size > 0 && (
					<View style={styles.section}>
						<Text style={styles.sectionTitle}>Add-Ons</Text>
						{Array.from(selectionTotals.entries()).map(([groupName, selMap]) => (
							<Divider key={groupName} border={false} direction="column">
								<Text style={styles.selectionGroupName}>{groupName}</Text>
								{Array.from(selMap.entries()).map(([name, qty]) => (
									<Divider key={name} borderColor="blue">
										<Text style={styles.label}>{name}</Text>
										<Text>{qty} {qty === 1 ? "person" : "people"}</Text>
									</Divider>
								))}
							</Divider>
						))}
					</View>
				)}

				<View style={styles.section}>
					<Text style={styles.sectionTitle}>Components</Text>
					{components.map((c) => (
						<Divider key={String(c.id)} borderColor="blue">
							<Text style={styles.label}>{c.name}</Text>
							<Text>{getComponentDisplayQuantity(c)}</Text>
						</Divider>
					))}
				</View>

				{showPrices && (
					<View style={styles.section}>
						<Text style={styles.sectionTitle}>Pricing</Text>
						{subtotal != null && (
							<View style={styles.row}>
								<Text style={styles.label}>Subtotal</Text>
								<Text>{formatPrice(subtotal)}</Text>
							</View>
						)}
						{service_fee != null && (
							<View style={styles.row}>
								<Text style={styles.label}>Service Fee</Text>
								<Text>{formatPrice(service_fee)}</Text>
							</View>
						)}
						{tax != null && (
							<View style={styles.row}>
								<Text style={styles.label}>Sales Tax</Text>
								<Text>{formatPrice(tax)}</Text>
							</View>
						)}
						{total != null && (
							<View style={styles.totalRow}>
								<Text style={styles.totalText}>Total</Text>
								<Text style={styles.totalText}>{formatPrice(total)}</Text>
							</View>
						)}
					</View>
				)}
			</Page>
		</Document>
	);
}

export async function generateCateringOrderPdf(
	order: Order,
	franchise: Franchise,
	components: OrderComponent[],
): Promise<Buffer> {
	return renderToBuffer(
		<CateringOrderDocument
			order={order}
			franchise={franchise}
			components={components}
			showPrices={false}
		/> as any);
}
