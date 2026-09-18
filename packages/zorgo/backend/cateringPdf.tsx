import React from "react";
import { formatInTimeZone } from "date-fns-tz";
import type { Franchise, Order, OrderComponent } from "../universal";
import {
	formatAddOnPrice,
	formatCateringLineLabel,
	formatPhone,
	formatPrice,
	getComponentDisplayQuantity,
	itemizeOrder,
	orderRef,
} from "../universal";
import { LOCATION_ORDERING_TIMEZONE } from "../universal/utils/locationOrderingAvailability";

async function getPdf() {
	return import("@react-pdf/renderer");
}

export interface OrderPdfSections {
	eventDetails: boolean;
	/** Whether the item breakdown renders inside the Pricing section. */
	items: boolean;
	/** Whether each item's line shows its add-on selections, indented underneath it. */
	addOns: boolean;
	components: boolean;
	pricing: boolean;
}

/** What every email attaches today. Keep byte-for-byte identical — this is the brief a
 *  kitchen prints from. */
export const ORDER_PDF_BRIEF: OrderPdfSections = {
	eventDetails: true,
	items: true,
	addOns: true,
	components: true,
	pricing: true,
};

/** What a customer downloads: no staff contact block, no kitchen component table. */
export const ORDER_PDF_RECEIPT: OrderPdfSections = {
	eventDetails: false,
	items: true,
	addOns: true,
	components: false,
	pricing: true,
};

export interface GenerateOrderPdfOptions {
	components: OrderComponent[];
	sections?: OrderPdfSections;
}

export async function generateOrderPdf(
	order: Order,
	franchise: Franchise,
	options: GenerateOrderPdfOptions,
): Promise<Buffer> {
	const { renderToBuffer } = await getPdf();
	return renderToBuffer((await buildOrderPdfDocument(order, franchise, options)) as any);
}

function formatHeaderDate(value: Date | string) {
	return formatInTimeZone(new Date(value), LOCATION_ORDERING_TIMEZONE, "MMM d, yyyy 'at' h:mm a");
}

/** Split out from generateOrderPdf so a test can assert on the element tree without
 *  invoking @react-pdf/renderer's actual PDF renderer. */
export async function buildOrderPdfDocument(
	order: Order,
	franchise: Franchise,
	{ components, sections = ORDER_PDF_BRIEF }: GenerateOrderPdfOptions,
) {
	const { Document, Page, Text, View, StyleSheet } = await getPdf();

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
			marginBottom: 4,
			textTransform: "uppercase",
			fontWeight: "semibold",
			textAlign: "center",
		},
		headerMeta: {
			fontSize: 9,
			color: "#999",
			marginBottom: 24,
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
		invoiceLine: {
			marginBottom: 8,
		},
		invoiceLineRow: {
			flexDirection: "row",
			alignItems: "flex-end",
		},
		invoiceLineName: {
			fontSize: 11,
			fontFamily: "Helvetica-Bold",
			color: "#111",
		},
		invoiceDots: {
			flexGrow: 1,
			marginHorizontal: 4,
			marginBottom: 3,
			borderBottomWidth: 1,
			borderBottomColor: "#bbb",
			borderBottomStyle: "dotted",
		},
		invoiceLinePrice: {
			fontSize: 11,
			fontFamily: "Helvetica-Bold",
			color: "#111",
		},
		invoiceLineSublabel: {
			fontSize: 9,
			color: "#888",
			marginTop: 1,
		},
		invoiceAddOnRow: {
			flexDirection: "row",
			justifyContent: "space-between",
			paddingLeft: 14,
			marginTop: 2,
		},
		invoiceAddOnName: {
			fontSize: 9,
			color: "#666",
		},
		invoiceAddOnPrice: {
			fontSize: 9,
			color: "#999",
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

	// Local to this render — closes over Text/View/styles so the brief and receipt
	// variants can share one header and one pricing footer without duplicating markup.
	function PdfHeader() {
		const subtitle = [franchise.name, order.is_catering ? "CATERING ORDER" : null, `#${orderRef(order)}`]
			.filter(Boolean)
			.join("   ·   ");
		const meta = [
			`Placed ${formatHeaderDate(order.time_placed)}`,
			order.time_requested ? `For ${formatHeaderDate(order.time_requested)}` : null,
		]
			.filter(Boolean)
			.join("   ·   ");

		return (
			<>
				<Text style={styles.title}>{sections.eventDetails ? "Catering Order Brief" : "Order Receipt"}</Text>
				<Text style={styles.subtitle}>{subtitle}</Text>
				<Text style={styles.headerMeta}>{meta}</Text>
			</>
		);
	}

	function PdfPricing({ itemized }: { itemized: ReturnType<typeof itemizeOrder> }) {
		return (
			<View style={styles.section}>
				<Text style={styles.sectionTitle}>Pricing</Text>
				{sections.items &&
					itemized.lines.map((line, i) => (
						<View key={i} style={styles.invoiceLine}>
							<View style={styles.invoiceLineRow}>
								<Text style={styles.invoiceLineName}>
									{line.name}
									{!line.perPerson && line.quantity > 1 ? ` × ${line.quantity}` : ""}
								</Text>
								<View style={styles.invoiceDots} />
								<Text style={styles.invoiceLinePrice}>{formatPrice(line.lineTotal)}</Text>
							</View>
							{line.perPerson && <Text style={styles.invoiceLineSublabel}>{formatCateringLineLabel(line)}</Text>}
							{line.perPerson && sections.addOns && (
								<View style={styles.invoiceAddOnRow}>
									<Text style={styles.invoiceAddOnName}>Base Price</Text>
									<Text style={styles.invoiceAddOnPrice}>{`${formatPrice(line.basePrice)}/person`}</Text>
								</View>
							)}
							{sections.addOns &&
								line.addOns.map((addOn, j) => (
									<View key={j} style={styles.invoiceAddOnRow}>
										<Text style={styles.invoiceAddOnName}>{addOn.name}</Text>
										<Text style={styles.invoiceAddOnPrice}>{formatAddOnPrice(addOn, line.perPerson)}</Text>
									</View>
								))}
						</View>
					))}
				{itemized.discount > 0 && (
					<View style={styles.row}>
						<Text style={styles.label}>Discount</Text>
						<Text>{`(${formatPrice(itemized.discount)})`}</Text>
					</View>
				)}
				<View style={styles.row}>
					<Text style={styles.label}>Service Fee</Text>
					<Text>{formatPrice(itemized.serviceFee)}</Text>
				</View>
				<View style={styles.row}>
					<Text style={styles.label}>Sales Tax</Text>
					<Text>{formatPrice(itemized.tax)}</Text>
				</View>
				<View style={styles.totalRow}>
					<Text style={styles.totalText}>Total</Text>
					<Text style={styles.totalText}>{formatPrice(itemized.total)}</Text>
				</View>
			</View>
		);
	}

	const { customer } = order;
	const itemized = itemizeOrder(order);
	// Staff asked for the headcount to be big again — it's the one number the
	// kitchen sizes everything off, so it gets its own oversized row up top.
	const guestCount = order.items
		.filter((i) => i.per_person && i.status !== "removed")
		.reduce((sum, i) => sum + i.quantity, 0);

	return (
		<Document>
			<Page size="A4" style={styles.page}>
				{PdfHeader()}

				{sections.eventDetails && (
					<View style={styles.section}>
						<Text style={styles.sectionTitle}>Event Details</Text>
						<View style={styles.table}>
							{guestCount > 0 && (
								<View style={{ flexDirection: "row", borderBottomWidth: 1, borderBottomColor: "#e0e0e0" }}>
									<Text style={styles.tableLabelCell}>Guests</Text>
									<Text style={[styles.tableValueCell, { fontFamily: "Helvetica-Bold", fontSize: 18 }]}>{guestCount}</Text>
								</View>
							)}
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
								<Text style={styles.tableValueCell}>{formatInTimeZone(new Date(order.time_requested!), LOCATION_ORDERING_TIMEZONE, "MMMM d, yyyy")}</Text>
							</View>
							<View style={styles.tableRow}>
								<Text style={styles.tableLabelCell}>Pickup Time</Text>
								<Text style={styles.tableValueCell}>{formatInTimeZone(new Date(order.time_requested!), LOCATION_ORDERING_TIMEZONE, "h:mm a")}</Text>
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
				)}

				{sections.components && (
					<View style={styles.section}>
						<Text style={styles.sectionTitle}>Components</Text>
						<View style={styles.table}>
							<View style={styles.tableHeaderRow}>
								<Text style={styles.tableHeaderCell}>Component</Text>
								<Text style={styles.tableHeaderCellRight}>Quantity</Text>
							</View>
							{components.map((c, i) => (
								<View key={`${c.id}:${c.rule_id ?? ""}:${i}`} style={styles.tableRow}>
									<Text style={styles.tableNameCell}>{c.name}</Text>
									<Text style={styles.tableQtyCell}>{getComponentDisplayQuantity(c)}</Text>
								</View>
							))}
						</View>
					</View>
				)}

				{sections.pricing && PdfPricing({ itemized })}
			</Page>
		</Document>
	);
}
