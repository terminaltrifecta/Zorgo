import React from "react";
import {
	View,
	Text,
	ScrollView,
	StyleSheet,
	ActivityIndicator,
	Image,
} from "react-native";
import { usePathname } from "expo-router";
import useCustomerDisplayStore from "../../store/CustomerDisplayStore";

// react-native-external-display throws at module evaluation if its native
// module isn't initialized (e.g. no external display hardware present).
// Guard the require so the rest of the layout can still load.
let ExternalDisplay: React.ComponentType<any> | null = null;
let useExternalDisplay: () => Record<string, any> = () => ({});

try {
	const mod = require("react-native-external-display");
	ExternalDisplay = mod.default;
	useExternalDisplay = mod.useExternalDisplay;
} catch {
	// External display hardware not available — CustomerDisplay will be a no-op.
}
import { CartStore, BrandingStore } from "@zorgo/universal/store";
import { StripeStore } from "@zorgo/native/store";
import {
	calculateItemPrice,
	calculateOrderSubtotal,
} from "@zorgo/universal/utils/priceUtils";
import { FranchiseBranding, OrderItem } from "@zorgo/universal/interfaces";
import { LocationStore } from "@zorgo/universal/store";
const AMIGOS_LOGO = require("../../assets/images/amigoslogo.png");

const fmt = (cents: number) => `$${(cents / 100).toFixed(2)}`;

// ─── Sub-views ────────────────────────────────────────────────────────────────

const IdleView = React.memo(({ imageSource }: { imageSource?: any }) => {
	const locationName = LocationStore((state) => state.selectedLocation?.name);
	const franchise = LocationStore(
		(state) => state.selectedLocation?.franchise_id,
	);
	return (
		<View className=" w-full h-full p-8 flex-1 flex-col bg-black">
			<View className="flex-[1] items-center justify-center gap-6 ">
				<Text className="text-8xl font-bold text-white text-center">
					Welcome to {locationName}!
				</Text>
			</View>

			<View className="flex-[1] items-center justify-center">
				<Text className="text-xl font-bold text-white text-center">
					Franchise: {franchise}
				</Text>
			</View>

			<View className="flex-[1] items-center justify-center">
				{franchise === 1 && imageSource && (
					<Image
						source={imageSource}
						style={{ width: 360, height: 360, resizeMode: "contain" }}
					/>
				)}
			</View>

			<View className="flex-[1]">
				<Text className="text-xl font-bold text-white text-center mt-auto">
					Like what you see? Order online at amigosstreettacos.net for our
					latest offers!
				</Text>
			</View>
		</View>
	);
});

function OrderLineItem({
	item,
	color,
	accentColor,
}: {
	item: OrderItem;
	color: string;
	accentColor: string;
}) {
	const price = calculateItemPrice(item);
	const removedDefaults =
		item.components?.filter((c) => c.quantity_servings <= 0) ?? [];
	const hasModifiers =
		(item.selections?.length ?? 0) > 0 || removedDefaults.length > 0;
	return (
		<View style={styles.lineItem}>
			<View style={styles.lineItemMainRow}>
				<View style={styles.lineItemLeft}>
					<Text style={[styles.lineItemQty, { color }]}>{item.quantity}x</Text>
					<Text style={[styles.lineItemName, { color }]} numberOfLines={1}>
						{item.name}
					</Text>
				</View>
				<Text style={[styles.lineItemPrice, { color }]}>{fmt(price)}</Text>
			</View>
			{hasModifiers ? (
				<View style={styles.modifierList}>
					{item.selections?.flatMap((rule) =>
						rule.selections.map((selection, index) => (
							<View
								key={`${item.item_id}-${rule.rule_id}-${selection.id}-${index}`}
								style={styles.modifierRow}>
								<Text style={[styles.modifierText, { color }]}>
									- {selection.quantity > 1 ? `${selection.quantity}x ` : ""}
									{selection.name}
								</Text>
								{selection.upcharge > 0 && (
									<Text style={[styles.modifierPrice, { color: accentColor }]}>
										+{fmt(selection.upcharge * item.quantity)}
									</Text>
								)}
							</View>
						)),
					)}
					{removedDefaults.map((c) => (
						<View
							key={`${item.item_id}-removed-${c.id}`}
							style={styles.modifierRow}>
							<Text
								style={[
									styles.modifierText,
									{ color, textDecorationLine: "line-through" },
								]}>
								- No {c.name}
							</Text>
						</View>
					))}
				</View>
			) : null}
			{item.comments ? (
				<Text style={[styles.commentText, { color }]}>
					Comment: {item.comments}
				</Text>
			) : null}
		</View>
	);
}

function OrderSummaryView({
	branding,
	subtotal,
	tip,
	total,
	items,
}: {
	branding: FranchiseBranding;
	subtotal: number;
	tip: number;
	total: number;
	items: OrderItem[];
}) {
	const textColor = branding.background_text;
	const accentColor = branding.primary_color;

	return (
		<View style={styles.summaryContainer}>
			{/* Header */}
			<View style={[styles.summaryHeader, { backgroundColor: accentColor }]}>
				<Text
					style={[styles.summaryHeaderText, { color: branding.primary_text }]}>
					Your Order
				</Text>
			</View>

			<ScrollView
				style={styles.itemsList}
				contentContainerStyle={styles.itemsListContent}
				showsVerticalScrollIndicator={false}>
				{items.map((item, index) => (
					<OrderLineItem
						key={`${item.item_id}-${index}`}
						item={item}
						color={textColor}
						accentColor={accentColor}
					/>
				))}
			</ScrollView>

			{/* Totals */}
			<View style={[styles.totalsContainer, { borderTopColor: accentColor }]}>
				<TotalRow
					label="Subtotal"
					value={fmt(subtotal)}
					textColor={textColor}
				/>
				{tip > 0 && (
					<TotalRow label="Tip" value={fmt(tip)} textColor={textColor} />
				)}
				<View style={[styles.grandTotalRow, { borderTopColor: accentColor }]}>
					<Text style={[styles.grandTotalLabel, { color: accentColor }]}>
						Total
					</Text>
					<Text style={[styles.grandTotalValue, { color: accentColor }]}>
						{fmt(total)}
					</Text>
				</View>
			</View>
		</View>
	);
}

function TotalRow({
	label,
	value,
	textColor,
}: {
	label: string;
	value: string;
	textColor: string;
}) {
	return (
		<View style={styles.totalRow}>
			<Text style={[styles.totalLabel, { color: textColor }]}>{label}</Text>
			<Text style={[styles.totalValue, { color: textColor }]}>{value}</Text>
		</View>
	);
}

const ProcessingView = React.memo(
	({ branding }: { branding: FranchiseBranding }) => {
		return (
			<View style={styles.centeredFill}>
				<ActivityIndicator
					size="large"
					color={branding.primary_color}
					style={{ marginBottom: 24 }}
				/>
				<Text
					style={[styles.statusHeading, { color: branding.background_text }]}>
					Processing payment…
				</Text>
				<Text
					style={[styles.statusSubtext, { color: branding.background_text }]}>
					Please do not remove your card
				</Text>
			</View>
		);
	},
);

const SwipeView = React.memo(
	({ branding }: { branding: FranchiseBranding }) => {
		return (
			<View style={styles.centeredFill}>
				<Image
					source={require("../payment/assets/contactless.png")}
					style={styles.contactlessImage}
				/>
				<Text
					style={[styles.statusHeading, { color: branding.background_text }]}>
					Swipe, insert, or tap
				</Text>
				<Text
					style={[styles.statusSubtext, { color: branding.background_text }]}>
					Use your card on the reader
				</Text>
			</View>
		);
	},
);

function PaymentSummaryView({
	branding,
	subtotal,
	tax,
	serviceFee,
	discount,
	tip,
	total,
}: {
	branding: FranchiseBranding;
	subtotal: number;
	tax: number;
	serviceFee: number;
	discount: number;
	tip: number;
	total: number;
}) {
	return (
		<View style={styles.centeredFill}>
			<Text style={[styles.statusHeading, { color: branding.background_text }]}>
				Review your total
			</Text>
			<View style={styles.paymentBreakdownCard}>
				<TotalRow
					label="Subtotal"
					value={fmt(subtotal)}
					textColor={branding.background_text}
				/>
				<TotalRow
					label="Tax"
					value={fmt(tax)}
					textColor={branding.background_text}
				/>
				<TotalRow
					label="Service Fee"
					value={fmt(serviceFee)}
					textColor={branding.background_text}
				/>
				{discount > 0 && (
					<TotalRow
						label="Discount"
						value={`-${fmt(discount)}`}
						textColor={branding.background_text}
					/>
				)}
				{tip > 0 && (
					<TotalRow
						label="Tip"
						value={fmt(tip)}
						textColor={branding.background_text}
					/>
				)}
				<View
					style={[
						styles.grandTotalRow,
						{ borderTopColor: branding.primary_color },
					]}>
					<Text
						style={[styles.grandTotalLabel, { color: branding.primary_color }]}>
						Total
					</Text>
					<Text
						style={[styles.grandTotalValue, { color: branding.primary_color }]}>
						{fmt(total)}
					</Text>
				</View>
			</View>
		</View>
	);
}

function CashDueView({
	branding,
	amountDue,
}: {
	branding: FranchiseBranding;
	amountDue: number;
}) {
	return (
		<View style={styles.centeredFill}>
			<Text style={[styles.statusHeading, { color: branding.background_text }]}>
				Amount due
			</Text>
			<Text style={[styles.bigAmount, { color: branding.primary_color }]}>
				{fmt(amountDue)}
			</Text>
		</View>
	);
}

function CashChangeView({
	branding,
	cashPaid,
	chargedAmount,
}: {
	branding: FranchiseBranding;
	cashPaid: number;
	chargedAmount: number;
}) {
	const changeDue = Math.max(0, cashPaid - chargedAmount);
	return (
		<View style={styles.centeredFill}>
			<Text style={[styles.statusHeading, { color: branding.background_text }]}>
				Change due
			</Text>
			<Text style={[styles.bigAmount, { color: branding.primary_color }]}>
				{fmt(changeDue)}
			</Text>
		</View>
	);
}

function PartialPaidView({
	branding,
	amountPaid,
	remaining,
}: {
	branding: FranchiseBranding;
	amountPaid: number;
	remaining: number;
}) {
	return (
		<View style={styles.centeredFill}>
			<Text style={[styles.statusHeading, { color: branding.background_text }]}>
				Partial payment received
			</Text>
			<View style={styles.partialCard}>
				<TotalRow
					label="Paid"
					value={fmt(amountPaid)}
					textColor={branding.background_text}
				/>
				<View
					style={[
						styles.grandTotalRow,
						{ borderTopColor: branding.primary_color },
					]}>
					<Text
						style={[styles.grandTotalLabel, { color: branding.primary_color }]}>
						Remaining
					</Text>
					<Text
						style={[styles.grandTotalValue, { color: branding.primary_color }]}>
						{fmt(remaining)}
					</Text>
				</View>
			</View>
		</View>
	);
}

const ThankYouView = React.memo(
	({ branding }: { branding: FranchiseBranding }) => {
		return (
			<View style={styles.centeredFill}>
				<View
					style={[
						styles.thankYouBadge,
						{ backgroundColor: branding.primary_color },
					]}>
					<Text
						style={[styles.thankYouCheck, { color: branding.primary_text }]}>
						✓
					</Text>
				</View>
				<Text
					style={[styles.statusHeading, { color: branding.background_text }]}>
					Thank you!
				</Text>
				<Text
					style={[styles.statusSubtext, { color: branding.background_text }]}>
					Your order has been placed
				</Text>
			</View>
		);
	},
);

const FailedView = React.memo(
	({ branding }: { branding: FranchiseBranding }) => {
		return (
			<View style={styles.centeredFill}>
				<Text style={[styles.statusHeading, { color: "#EF4444" }]}>
					Payment failed
				</Text>
				<Text
					style={[styles.statusSubtext, { color: branding.background_text }]}>
					Please try again or use a different method
				</Text>
			</View>
		);
	},
);

// ─── Root component ───────────────────────────────────────────────────────────

export default function CustomerDisplay() {
	const pathname = usePathname();
	const screens = useExternalDisplay();
	const screenKeys = Object.keys(screens);
	const screenId = screenKeys[0];

	const items = CartStore((s) => s.workingOrder.items);
	const subtotal = CartStore((s) =>
		s.workingOrder.items.length > 0
			? calculateOrderSubtotal({ order: s.workingOrder })
			: 0,
	);
	const selectedTip = CartStore((s) => s.selectedTip);
	const branding = BrandingStore((s) => s.branding);
	const paymentStatus = StripeStore((s) => s.paymentStatus);
	const isCollecting = StripeStore((s) => s.isCollecting);
	const displayMode = useCustomerDisplayStore((s) => s.mode);
	const paymentSubtotal = useCustomerDisplayStore((s) => s.subtotal);
	const paymentTax = useCustomerDisplayStore((s) => s.tax);
	const paymentServiceFee = useCustomerDisplayStore((s) => s.serviceFee);
	const paymentDiscount = useCustomerDisplayStore((s) => s.discount);
	const paymentTip = useCustomerDisplayStore((s) => s.tip);
	const paymentTotal = useCustomerDisplayStore((s) => s.total);
	const cashAmountDue = useCustomerDisplayStore((s) => s.amountDue);
	const cashPaid = useCustomerDisplayStore((s) => s.cashPaid);
	const cashChargedAmount = useCustomerDisplayStore((s) => s.chargedAmount);
	const partialAmountPaid = useCustomerDisplayStore((s) => s.amountPaid);
	const partialRemaining = useCustomerDisplayStore((s) => s.remaining);

	const tip = selectedTip ?? 0;
	const total = subtotal + tip;
	const hasItems = items.length > 0;
	const isPaymentRoute = pathname.startsWith("/payment");

	const isPleaseWait = isPaymentRoute && paymentStatus === "processing";
	const isSucceeded = isPaymentRoute && paymentStatus === "succeeded";
	const isFailed = isPaymentRoute && paymentStatus === "failed";
	const isSwipe = isPaymentRoute && isCollecting;

	if (!screenId || !ExternalDisplay) {
		return null;
	}

	return (
		<View pointerEvents="none" style={styles.hiddenMainScreenHost}>
			<ExternalDisplay
				screen={screenId}
				fallbackInMainScreen={false}
				pointerEvents="none">
				<View
					pointerEvents="none"
					style={[styles.root, { backgroundColor: branding.background_color }]}>
					{isFailed ? (
						<FailedView branding={branding} />
					) : isSucceeded ? (
						<ThankYouView branding={branding} />
					) : isSwipe ? (
						<SwipeView branding={branding} />
					) : isPleaseWait ? (
						<ProcessingView branding={branding} />
					) : isPaymentRoute && displayMode === "cash_change" ? (
						<CashChangeView
							branding={branding}
							cashPaid={cashPaid}
							chargedAmount={cashChargedAmount}
						/>
					) : isPaymentRoute && displayMode === "cash_due" ? (
						<CashDueView branding={branding} amountDue={cashAmountDue} />
					) : isPaymentRoute && displayMode === "partial_paid" ? (
						<PartialPaidView
							branding={branding}
							amountPaid={partialAmountPaid}
							remaining={partialRemaining}
						/>
					) : isPaymentRoute && displayMode === "payment_summary" ? (
						<PaymentSummaryView
							branding={branding}
							subtotal={paymentSubtotal}
							tax={paymentTax}
							serviceFee={paymentServiceFee}
							discount={paymentDiscount}
							tip={paymentTip}
							total={paymentTotal}
						/>
					) : hasItems ? (
						<OrderSummaryView
							branding={branding}
							subtotal={subtotal}
							tip={tip}
							total={total}
							items={items}
						/>
					) : (
						<IdleView imageSource={AMIGOS_LOGO} />
					)}
				</View>
			</ExternalDisplay>
		</View>
	);
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
	root: {
		flex: 1,
	},
	hiddenMainScreenHost: {
		position: "absolute",
		width: 1,
		height: 1,
		top: -1000,
		left: -1000,
		overflow: "hidden",
	},

	// Idle
	centeredFill: {
		flex: 1,
		justifyContent: "center",
		alignItems: "center",
		padding: 40,
	},
	idleBadge: {
		width: 220,
		height: 220,
		borderRadius: 110,
		justifyContent: "center",
		alignItems: "center",
		marginBottom: 28,
		elevation: 8,
	},
	idleTagline: {
		fontSize: 36,
		fontWeight: "700",
		letterSpacing: 1,
	},
	idleSubtext: {
		fontSize: 20,
		opacity: 0.6,
		textAlign: "center",
	},

	// Order summary
	summaryContainer: {
		flex: 1,
	},
	summaryHeader: {
		paddingHorizontal: 32,
		paddingVertical: 20,
	},
	summaryHeaderText: {
		fontSize: 28,
		fontWeight: "700",
		letterSpacing: 0.5,
	},
	itemsList: {
		flex: 1,
	},
	itemsListContent: {
		paddingHorizontal: 32,
		paddingVertical: 16,
		gap: 12,
	},
	lineItem: {
		paddingVertical: 10,
		borderBottomWidth: 1,
		borderBottomColor: "rgba(255,255,255,0.08)",
	},
	lineItemMainRow: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "center",
	},
	lineItemLeft: {
		flexDirection: "row",
		alignItems: "center",
		flex: 1,
		gap: 10,
		marginRight: 16,
	},
	lineItemQty: {
		fontSize: 18,
		fontWeight: "600",
		opacity: 0.6,
		minWidth: 32,
	},
	lineItemName: {
		fontSize: 20,
		fontWeight: "500",
		flex: 1,
	},
	lineItemPrice: {
		fontSize: 20,
		fontWeight: "600",
	},
	modifierList: {
		marginTop: 6,
		marginLeft: 42,
		gap: 2,
	},
	modifierRow: {
		flexDirection: "row",
		justifyContent: "space-between",
		gap: 12,
	},
	modifierText: {
		fontSize: 15,
		opacity: 0.9,
		flex: 1,
	},
	modifierPrice: {
		fontSize: 15,
		fontWeight: "600",
	},
	commentText: {
		marginTop: 6,
		marginLeft: 42,
		fontSize: 15,
		opacity: 0.8,
		fontStyle: "italic",
	},

	// Totals
	totalsContainer: {
		paddingHorizontal: 32,
		paddingVertical: 20,
		borderTopWidth: 2,
		gap: 8,
	},
	totalRow: {
		flexDirection: "row",
		justifyContent: "space-between",
	},
	totalLabel: {
		fontSize: 20,
		opacity: 0.7,
	},
	totalValue: {
		fontSize: 20,
		fontWeight: "500",
	},
	grandTotalRow: {
		flexDirection: "row",
		justifyContent: "space-between",
		marginTop: 8,
		paddingTop: 12,
		borderTopWidth: 1,
	},
	grandTotalLabel: {
		fontSize: 28,
		fontWeight: "700",
	},
	grandTotalValue: {
		fontSize: 28,
		fontWeight: "700",
	},

	// Status screens (processing / thank-you / failed)
	statusHeading: {
		fontSize: 36,
		fontWeight: "700",
		marginBottom: 12,
		textAlign: "center",
	},
	statusSubtext: {
		fontSize: 20,
		opacity: 0.6,
		textAlign: "center",
	},
	paymentBreakdownCard: {
		width: "80%",
		maxWidth: 760,
		borderWidth: 1,
		borderColor: "rgba(255,255,255,0.15)",
		borderRadius: 16,
		paddingHorizontal: 24,
		paddingVertical: 20,
		gap: 8,
	},
	partialCard: {
		width: "70%",
		maxWidth: 680,
		borderWidth: 1,
		borderColor: "rgba(255,255,255,0.15)",
		borderRadius: 16,
		paddingHorizontal: 24,
		paddingVertical: 20,
		gap: 8,
	},
	bigAmount: {
		fontSize: 104,
		fontWeight: "700",
		textAlign: "center",
	},
	contactlessImage: {
		width: 160,
		height: 160,
		resizeMode: "contain",
		marginBottom: 24,
	},
	thankYouBadge: {
		width: 120,
		height: 120,
		borderRadius: 60,
		justifyContent: "center",
		alignItems: "center",
		marginBottom: 28,
		elevation: 8,
	},
	thankYouCheck: {
		fontSize: 60,
		fontWeight: "700",
		lineHeight: 68,
	},
});
