import { View, Text, StyleSheet, TouchableOpacity, Pressable } from "react-native";
import { BrandingStore, calculateOrderTotal, Order } from "@zorgo";
import { addToPrintQueue } from "@zorgo/native/store/PrinterStore";
import { Ionicons } from "@expo/vector-icons";
import useOrderStore from "@zorgo/universal/store/OrderStore";
import { format } from "date-fns";
import { addMinutes } from "date-fns";
import { useGetMenu } from "@zorgo";

const WHITE = "rgb(255,255,255)";
const BLACK = "rgb(75,75,100)";
const BLACK_75 = "rgba(75,75,100,.75)"
const BLACK_50 = "rgba(75,75,100,.5)";
const BLACK_15 = "rgba(75,75,100,.15)";
const SECONDARY_BG = "rgb(235,235,235)";

const ZORGO_PURPLE = "rgb(153,67,233)";
const FADED_ZORGO_PURPLE = "rgb(175, 126, 221)";

const OrderSummary = ({ order }: { order: Order }) => {


	const branding = BrandingStore((state) => state.branding);
	const PRIMARY = branding?.primary_color;
	const ON_PRIMARY = branding?.text_color;
	const ACCENT = branding?.accent_color;
	

	const selectedDate = useOrderStore((state) => state.selectedDate);
	const isActiveOrder = order.order_status === 1 && !selectedDate;
	const menu = useGetMenu();
	const completeOrder = useOrderStore((state) => state.completeOrder);

	const subTotal = calculateOrderTotal(order);
	const total = (subTotal * 1.06).toFixed(2);

	return (
		<View style={[styles.container]}>
			<View
				style={
					isActiveOrder ? [styles.activeOrderHeader] : [styles.inactiveOrderHeader]
				}
				className="bg-accent"
			>
				{/* name and buttons */}
				<View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
					<View style={{ flex: 1, marginRight: 12 }}>
						<Text style={{ color: ON_PRIMARY, fontSize: 20, fontWeight: 600 }}>
							{order.customer.first_name + " " + order.customer.last_name}
						</Text>

						{/* order info*/}
						<View style={{ opacity: 0.75, marginTop: 4 }}>
							<Text style={{ color: ON_PRIMARY, fontWeight: 600 }}>
								#{order.order_id}  -  {order.type_id === 1 ? "Dine In" : "To Go"}
							</Text>

							{isActiveOrder ? (
								<Text style={{ color: ON_PRIMARY }}>
									{/* Calculate due time by adding time_requested (minutes) to time_placed */}
									Due at {format(addMinutes(order.time_placed, 20), "h:mm a")}
								</Text>
							) : (
								<View>
									<Text className="font-bold text-white">Past Order</Text>
									<Text style={{ color: ON_PRIMARY }}>
										Ordered at {format(order.time_placed as Date, "MM/d/yy h:mm a")}
									</Text>
								</View>
							)}

							<Text style={{ color: ON_PRIMARY }}>
								{order.customer.phone.replace(
									/(\d{3})(\d{3})(\d{4})/,
									"($1) $2-$3"
								)}
							</Text>
						</View>
					</View>

					<View style={{ flexDirection: "row", alignItems: "center" }}>
						<Pressable style={styles.headerButton} onPress={() => addToPrintQueue(order)}>
							<Ionicons name="print-outline" size={24} color={BLACK} />
						</Pressable>

						{order.order_status === 1 && (
							<Pressable
								style={[styles.headerButton, { marginLeft: 10 }]}
								onPress={() => completeOrder(order.order_id)}
							>
								<Text style={{ fontSize: 16, fontWeight: 600, color: BLACK }}>Complete</Text>
							</Pressable>
						)}
					</View>
				</View>
			</View>

			<View style={styles.content}>
				{order.items.map((item, index) => (
					<View style={{ marginBottom: 20, flexDirection: "row" }} key={index}>
						<Text style={styles.itemCount}>{item.quantity}</Text>

						<View style={{ flex: 1 }}>
							<Text style={styles.itemName}>{item.name}</Text>

							<View style={{ marginLeft: 10, flex: 1 }}>
								{/* Render rules selections */}
								{item.selections?.map((ruleSelection) => {
									const menuItem = menu.find(
										(m) => m.base_item_id === item.item_id
									);
									const rule = menuItem?.rules?.find(
										(r) => r.rule_id === ruleSelection.rule_id
									);
									return (
										<View key={ruleSelection.rule_id}>
											<Text style={styles.ruleName}>
												{rule?.group_name || `Rule ${ruleSelection.rule_id}`}
											</Text>
											{ruleSelection.selections.map((selection) => (

												<Text key={selection.id} style={styles.itemComponent}>
													• {selection.name}{" "}
													{selection.upcharge > 0
														? `+$${(selection.upcharge / 100).toFixed(2)}`
														: ""}
												</Text>
											))}
										</View>
									);
								})}

								{item.components && item.components.length > 0 && (
									<View>
										<Text style={styles.ruleName}>Removed Ingredients</Text>
										{item.components.map((component, compIndex) => {
											if (component.quantity_servings === 0) {
												return (
													<Text key={compIndex} style={styles.itemComponent}>
														• {component.name}
													</Text>
												);
											}
											return null;
										})}
									</View>
								)}

								{item.comments && (
									<Text style={styles.itemComponent}>
										{"Comments from customer: " + item.comments}
									</Text>
								)}
							</View>
						</View>
					</View>
				))}
			</View>
			<Text style={styles.orderTotal}>
				{"$" + (Number(total) / 100).toFixed(2)}
			</Text>


		</View>
	);
};

const styles = StyleSheet.create({
	container: {
		backgroundColor: WHITE,
		borderColor: "rgba(75,75,100,.1)",
		borderWidth: 0,
		padding: 0,
		borderRadius: 18,
		margin: 20,
		elevation: 8,
		overflow: "hidden",
		flex: 1,

	},

	content: {
		padding: 20,
		flex: 1,
	},

	activeOrderHeader: {
		backgroundColor: WHITE,
		padding: 20,
		borderRadius: 0,
	},
	inactiveOrderHeader: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "center",
		padding: 20,
		borderRadius: 0,
	},
	headerButton: {
		backgroundColor: WHITE,
		padding: 8,
		paddingHorizontal: 16,
		borderRadius: 12
	},
	printButton: {
		backgroundColor: "rgba(255,255,255,0.2)",
		paddingHorizontal: 12,
		paddingVertical: 8,
		borderRadius: 10,
		marginRight: 15,
		color: "white",
		//elevation: 20,
	},

	orderTypeImage: {
		width: 35,
		height: 35,
	},

	orderTypeLabel: {
		color: "white",
		fontSize: 16,
	},

	name: {
		fontSize: 22,
		fontWeight: 600,
		color: "white",
	},
	dueWarning: {
		color: "white",
	},
	time: {
		fontWeight: 600,
		fontSize: 16,
		color: "rgb(50,50,50)",
	},

	itemCount: {
		fontSize: 20,
		fontWeight: 700,
		marginRight: 10,
		color: "rgb(50,50,50)",
	},

	itemName: {
		fontSize: 20,
		fontWeight: 600,
		color: "rgb(50,50,50)",
		marginBottom: 10,
	},

	itemSpec: {
		fontSize: 15,
		fontWeight: 300,
		color: "rgb(50,50,50)",
	},

	itemComponent: {
		fontSize: 14,
		fontWeight: 400,
		color: "rgb(100,100,100)",
		marginTop: 2,
	},

	ruleName: {
		fontSize: 15,
		fontWeight: 600,
		color: "rgb(50,50,50)",
		marginTop: 8,
		marginBottom: 4,
	},

	componentPrice: {
		fontSize: 12,
		fontWeight: 500,
		color: ZORGO_PURPLE,
	},

	orderTotal: {
		fontSize: 30,
		textAlign: "right",
		margin: 20,
		fontWeight: 700,
		color: "rgb(50,50,50)",
	},
	orderCompleteButton: {
		backgroundColor: ZORGO_PURPLE,
		padding: 10,
		borderRadius: 10,
		margin: 20,
		color: "white",
		fontSize: 16,
		fontWeight: 600,
		elevation: 20,
	},
	orderCompleteButtonText: {
		color: "white",
		fontSize: 16,
		fontWeight: 600,
		textAlign: "center",
	},
	shadow: {
		shadowColor: "rgba(75,75,100,.5)",
		shadowOffset: { width: 0, height: 4 },
		shadowOpacity: 0,
		shadowRadius: 10,
		elevation: 10,
	},

	darkShadow: {
		shadowColor: "rgb(0,0,0)",
		shadowOffset: { width: 0, height: 4 },
		shadowOpacity: 0,
		shadowRadius: 10,
		elevation: 10,
	},
});

export default OrderSummary;
