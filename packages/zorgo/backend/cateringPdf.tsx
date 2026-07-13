import React from "react";
import { formatInTimeZone } from "date-fns-tz";
import type { Franchise, Order, OrderComponent } from "../universal";
import { formatPhone, formatPrice, getComponentDisplayQuantity } from "../universal";
import { LOCATION_ORDERING_TIMEZONE } from "../universal/utils/locationOrderingAvailability";

async function getPdf() {
	return import("@react-pdf/renderer");
}

interface Props {
	showPrices: boolean;
	order: Order;
	franchise: Franchise;
	components: OrderComponent[];
}

export async function generateCateringOrderPdf(
	order: Order,
	franchise: Franchise,
	components: OrderComponent[],
): Promise<Buffer> {
	const { Document, Page, Text, View, StyleSheet, renderToBuffer } = await getPdf();

	const styles = StyleSheet.create({
		page: { padding: 40, fontSize: 11, fontFamily: "Helvetica", color: "#111" },
		title: {
			fontSize: 18,
			marginBottom: 4,
			textTransform: "uppercase",
			fontWeight: "bold",
			textAlign: "center",
		},
		subtitle: {
			fontSize: 12,
			color: "#777",
			marginBottom: 24,
			textTransform: "uppercase",
			fontWeight: "semibold",
			textAlign: "center",
		},
		section: { marginBottom: 20 },
		sectionTitle: {
			fontSize: 10,
			fontFamily: "Helvetica-Bold",
			marginBottom: 6,
			textTransform: "uppercase",
			color: "#444",
		},
		table: {
			borderWidth: 1,
			borderColor: "#ccc",
		},
		tableHeaderRow: {
			flexDirection: "row",
			backgroundColor: "#f0f0f0",
		},
		tableHeaderCell: {
			padding: 6,
			flex: 1,
			fontFamily: "Helvetica-Bold",
			fontSize: 9,
			color: "#555",
			textTransform: "uppercase",
		},
		tableHeaderCellRight: {
			padding: 6,
			flex: 1,
			fontFamily: "Helvetica-Bold",
			fontSize: 9,
			color: "#555",
			textTransform: "uppercase",
			textAlign: "right",
		},
		tableRow: {
			flexDirection: "row",
			borderTopWidth: 1,
			borderTopColor: "#e0e0e0",
		},
		tableLabelCell: {
			padding: 6,
			flex: 1,
			fontFamily: "Helvetica-Bold",
			fontSize: 10,
			color: "#333",
			borderRightWidth: 1,
			borderRightColor: "#e0e0e0",
			backgroundColor: "#fafafa",
		},
		tableValueCell: {
			padding: 6,
			flex: 2,
		},
		tableNameCell: {
			padding: 6,
			flex: 3,
		},
		tableQtyCell: {
			padding: 6,
			flex: 1,
			textAlign: "right",
		},
		tableGroupRow: {
			flexDirection: "row",
			backgroundColor: "#f5f5f5",
			borderTopWidth: 1,
			borderTopColor: "#e0e0e0",
		},
		tableGroupCell: {
			padding: 5,
			paddingLeft: 8,
			fontSize: 9,
			fontFamily: "Helvetica-Bold",
			color: "#666",
			textTransform: "uppercase",
			flex: 1,
		},
		row: {
			flexDirection: "row",
			justifyContent: "space-between",
			marginBottom: 3,
		},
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
		twoColumn: {
			flexDirection: "row",
			marginBottom: 20,
		},
		column: {
			flex: 1,
		},
		columnLeft: {
			flex: 1,
			marginRight: 8,
		},
		columnRight: {
			flex: 1,
			marginLeft: 8,
		},
	});

	const { customer, order_id, order_code, time_requested, subtotal, service_fee, tax, total } = order;
	const activeItems = order.items.filter((i) => i.status !== "removed");

	const selectionTotals = new Map<string, Map<string, number>>();
	for (const item of activeItems) {
		for (const group of item.selections ?? []) {
			if (!selectionTotals.has(group.group_name ?? "")) {
				selectionTotals.set(group.group_name ?? "", new Map());
			}
			const groupMap = selectionTotals.get(group.group_name ?? "")!;
			for (const sel of group.selections.filter((s) => s.status !== "removed" && s.quantity > 0)) {
				groupMap.set(sel.name, (groupMap.get(sel.name) ?? 0) + sel.quantity);
			}
		}
	}

	// Components chosen via rule selections (e.g. spreads) can be drawn from more than one
	// rule group even though they share the same underlying component id (same YCG picked for
	// both "Gyro Bar" and "Pita Chip Dip Choice"). Group them by their originating rule group,
	// mirroring the selectionTotals pattern above, so each group's picks stay distinguishable.
	// This intentionally re-derives from `order` rather than reusing getOrderComponentBreakdown,
	// which flattens across the whole order by design (shared with the catering email templates).
	const mergeComponent = (map: Map<number, OrderComponent>, c: OrderComponent) => {
		const existing = map.get(c.id);
		if (existing) {
			const existingTotal = (existing.serving_weight ?? 1) * existing.quantity_servings;
			const cTotal = (c.serving_weight ?? 1) * c.quantity_servings;
			existing.serving_weight = 1;
			existing.quantity_servings = existingTotal + cTotal;
		} else {
			map.set(c.id, { ...c });
		}
	};

	const componentGroupTotals = new Map<string, Map<number, OrderComponent>>();
	const includedComponents = new Map<number, OrderComponent>();
	for (const item of activeItems) {
		for (const component of item.components ?? []) {
			mergeComponent(includedComponents, {
				...component,
				quantity_servings: component.quantity_servings * item.quantity,
			});
		}

		for (const group of item.selections ?? []) {
			const componentSels = group.selections.filter(
				(sel) => sel.type === "component" && sel.status !== "removed" && sel.quantity > 0,
			);
			if (componentSels.length === 0) continue;

			const groupName = group.group_name ?? "";
			if (!componentGroupTotals.has(groupName)) {
				componentGroupTotals.set(groupName, new Map());
			}
			const groupMap = componentGroupTotals.get(groupName)!;
			const componentCount = componentSels.length;
			for (const sel of componentSels) {
				mergeComponent(groupMap, {
					id: sel.id,
					name: sel.name,
					component_type_id: sel.component_type_id ?? 0,
					serving_weight: sel.serving_weight,
					measurement_type: sel.measurement_type,
					display_unit: sel.display_unit,
					quantity_servings: sel.serving_weight != null
						? item.quantity / componentCount
						: sel.quantity * (item.quantity / componentCount),
				});
			}
		}
	}

	return renderToBuffer(
		<Document>
			<Page size="A4" style={styles.page}>
				<Text style={styles.title}>Catering Order Brief</Text>
				<Text style={styles.subtitle}>{franchise.name} · {order_code ?? `#${order_id}`}</Text>

				<View style={styles.section}>
					<Text style={styles.sectionTitle}>Event Details</Text>
					<View style={styles.table}>
						<View style={{ flexDirection: "row" }}>
							<Text style={styles.tableLabelCell}>Name</Text>
							<Text style={styles.tableValueCell}>{customer.first_name} {customer.last_name}</Text>
						</View>
						<View style={styles.tableRow}>
							<Text style={styles.tableLabelCell}>Email</Text>
							<Text style={styles.tableValueCell}>{customer.email}</Text>
						</View>
						<View style={styles.tableRow}>
							<Text style={styles.tableLabelCell}>Phone</Text>
							<Text style={styles.tableValueCell}>{formatPhone(customer.phone.replace(/\D/g, ""))}</Text>
						</View>
						<View style={styles.tableRow}>
							<Text style={styles.tableLabelCell}>Pickup Date</Text>
							<Text style={styles.tableValueCell}>{formatInTimeZone(new Date(time_requested!), LOCATION_ORDERING_TIMEZONE, "MMMM d, yyyy")}</Text>
						</View>
						<View style={styles.tableRow}>
							<Text style={styles.tableLabelCell}>Pickup Time</Text>
							<Text style={styles.tableValueCell}>{formatInTimeZone(new Date(time_requested!), LOCATION_ORDERING_TIMEZONE, "h:mm a")}</Text>
						</View>
						{order.location_name && (
							<View style={styles.tableRow}>
								<Text style={styles.tableLabelCell}>Location</Text>
								<Text style={styles.tableValueCell}>{order.location_name}</Text>
							</View>
						)}
						<View style={styles.tableRow}>
							<Text style={styles.tableLabelCell}>Utensils Needed?</Text>
							<Text style={styles.tableValueCell}>Yes</Text>
						</View>
					</View>
				</View>

				<View style={styles.section}>
					<Text style={styles.sectionTitle}>Items Ordered</Text>
					<View style={styles.table}>
						<View style={styles.tableHeaderRow}>
							<Text style={styles.tableHeaderCell}>Item</Text>
							<Text style={styles.tableHeaderCellRight}>Guests</Text>
						</View>
						{activeItems.map((item) => (
							<View key={String(item.order_item_id)} style={styles.tableRow}>
								<Text style={styles.tableNameCell}>{item.name}</Text>
								<Text style={styles.tableQtyCell}>{item.quantity}</Text>
							</View>
						))}
					</View>
				</View>

				<View style={styles.twoColumn}>
					{selectionTotals.size > 0 && (
						<View style={styles.columnLeft}>
							<Text style={styles.sectionTitle}>Add-Ons</Text>
							<View style={styles.table}>
								<View style={styles.tableHeaderRow}>
									<Text style={styles.tableHeaderCell}>Add-On</Text>
									<Text style={styles.tableHeaderCellRight}>Qty</Text>
								</View>
								{Array.from(selectionTotals.entries()).map(([groupName, selMap]) => (
									<React.Fragment key={groupName}>
										<View style={styles.tableGroupRow}>
											<Text style={styles.tableGroupCell}>{groupName}</Text>
										</View>
										{Array.from(selMap.entries()).map(([name, qty]) => (
											<View key={name} style={styles.tableRow}>
												<Text style={styles.tableNameCell}>{name}</Text>
												<Text style={styles.tableQtyCell}>{qty}</Text>
											</View>
										))}
									</React.Fragment>
								))}
							</View>
						</View>
					)}

					<View style={selectionTotals.size > 0 ? styles.columnRight : styles.column}>
						<Text style={styles.sectionTitle}>Components</Text>
						<View style={styles.table}>
							<View style={styles.tableHeaderRow}>
								<Text style={styles.tableHeaderCell}>Component</Text>
								<Text style={styles.tableHeaderCellRight}>Quantity</Text>
							</View>
							{Array.from(componentGroupTotals.entries()).map(([groupName, compMap]) => (
								<React.Fragment key={groupName}>
									<View style={styles.tableGroupRow}>
										<Text style={styles.tableGroupCell}>{groupName}</Text>
									</View>
									{Array.from(compMap.values()).map((c) => (
										<View key={`${groupName}-${c.id}`} style={styles.tableRow}>
											<Text style={styles.tableNameCell}>{c.name}</Text>
											<Text style={styles.tableQtyCell}>{getComponentDisplayQuantity(c)}</Text>
										</View>
									))}
								</React.Fragment>
							))}
							{includedComponents.size > 0 && (
								<React.Fragment>
									<View style={styles.tableGroupRow}>
										<Text style={styles.tableGroupCell}>Included</Text>
									</View>
									{Array.from(includedComponents.values()).map((c) => (
										<View key={`included-${c.id}`} style={styles.tableRow}>
											<Text style={styles.tableNameCell}>{c.name}</Text>
											<Text style={styles.tableQtyCell}>{getComponentDisplayQuantity(c)}</Text>
										</View>
									))}
								</React.Fragment>
							)}
						</View>
					</View>
				</View>

				{components.length > 0 && (
					<View style={styles.section}>
						<Text style={styles.sectionTitle}>Total (All Groups)</Text>
						<View style={styles.table}>
							<View style={styles.tableHeaderRow}>
								<Text style={styles.tableHeaderCell}>Component</Text>
								<Text style={styles.tableHeaderCellRight}>Quantity</Text>
							</View>
							{components.map((c) => (
								<View key={`total-${c.id}`} style={styles.tableRow}>
									<Text style={styles.tableNameCell}>{c.name}</Text>
									<Text style={styles.tableQtyCell}>{getComponentDisplayQuantity(c)}</Text>
								</View>
							))}
						</View>
					</View>
				)}

				{subtotal != null || tax != null || total != null ? (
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
				) : null}
			</Page>
		</Document> as any
	);
}
