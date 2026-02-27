import { View, Text, Pressable, StyleSheet } from "react-native";
import { BrandingStore, calculateOrderTotal, getOrderMethod, Order, OrderItem } from "@zorgo";
import { addToPrintQueue } from "@zorgo/native/store/PrinterStore";
import { Ionicons } from "@expo/vector-icons";
import useOrderStore from "@zorgo/universal/store/OrderStore";
import { format } from "date-fns";
import { addMinutes } from "date-fns";
import { useGetMenu } from "@zorgo";
import { twMerge } from "tailwind-merge";
import { useRouter, Href } from "expo-router";
import { CreditCard } from "iconoir-react-native";

const POS_METHOD_ID = 3;

const OrderSummary = ({ order }: { order: Order }) => {
	const router = useRouter();
	const branding = BrandingStore((state) => state.branding);

	const selectedDate = useOrderStore((state) => state.startDate);

	const isActiveOrder = (order.order_status !== 2 && !selectedDate && order.order_status !== 1)
	const isPastOrder = order.order_status === 2

	const completeOrder = useOrderStore((state) => state.completeOrder);

	// Be defensive: persisted/partial orders may not have these arrays yet.
	const items = order?.items ?? [];


	// Determine if this is an unpaid POS order
	const isPosOrder = order.method_id === POS_METHOD_ID;
	const isUnpaid = order.order_status === 1;

	const charges = order?.charges ?? [];

	const total = charges.reduce((sum, c) => sum + (c.total || 0), 0);

	const handlePayOrder = () => {
		router.push(`/payment?orderId=${order.order_id}` as Href);
	};

	return (
		<View
			className="bg-white rounded-2xl m-5 overflow-hidden flex-1"
			style={styles.shadow}>
			<View
				className={twMerge(
					"p-5",
					isActiveOrder
						? "bg-accent"
						: " bg-primary flex-row justify-between items-center",
				)}>
				{/* name and buttons */}
				<View className="flex-row justify-between items-start">
					<View className="flex-1 mr-3">
						<Text
							className={twMerge(
								"text-xl font-semibold",
								isActiveOrder ? "text-accentText" : "text-primaryText",
							)}>
							{order.customer.first_name + " " + order.customer.last_name}
						</Text>

						{/* order info*/}
						<View className="opacity-75 mt-1">
							<Text
								className={twMerge(
									"font-semibold",
									isActiveOrder ? "text-accentText" : "text-primaryText",
								)}>
								#{order.order_id} - {order.type_id === 1 ? "Dine In" : "To Go"}{" "}
								- {getOrderMethod(order.method_id)}
							</Text>

							{isActiveOrder && (
								<Text
									className={twMerge(
										"text-primaryText",
										isActiveOrder ? "text-accentText" : "text-primaryText",
									)}>
									Due at {format(addMinutes(order.time_placed, 20), "h:mm a")}
								</Text>
							)}

							{isPastOrder && (
								<View className="flex flex-row justify-between">
									<Text
										className={twMerge(
											"font-bold",
											isActiveOrder ? "text-accentText" : "text-primaryText",
										)}>
										Past Order
									</Text>
									<Text
										className={twMerge(
											"text-primaryText",
											isActiveOrder ? "text-accentText" : "text-primaryText",
										)}>
										Ordered at{" "}
										{format(order.time_placed as Date, "MM/d/yy h:mm a")}
									</Text>
								</View>
							)}



							<Text
								className={twMerge(
									"text-primaryText",
									isActiveOrder ? "text-accentText" : "text-primaryText",
								)}>
								{(order.customer?.phone || "").replace(
									/(\d{3})(\d{3})(\d{4})/,
									"($1) $2-$3",
								) || ""}
							</Text>
						</View>
					</View>

					<View className="flex-row items-center">
						<Pressable
							className="bg-primary p-2 px-4 rounded-xl"
							onPress={() => addToPrintQueue(order, true)}>
							<Ionicons
								name="print-outline"
								size={24}
								color={branding?.primary_text}
							/>
						</Pressable>

						{isActiveOrder && (
							<Pressable
								className="bg-primary p-2 px-4 rounded-xl ml-2.5"
								onPress={() => completeOrder(order.order_id)}>
								<Text className={"font-semibold text-primaryText"}>
									Complete
								</Text>
							</Pressable>
						)}

						{/* Pay button for unpaid POS orders */}
						{isPosOrder && isUnpaid && (
							<Pressable
								className="bg-background items-center flex-row gap-2 p-2 px-4 rounded-xl ml-2.5"
								onPress={handlePayOrder}>
								<CreditCard width={16} height={16} strokeWidth={2} color={branding?.background_text} />
								<Text className={"font-semibold text-backgroundText"}>Pay</Text>
							</Pressable>
						)}
					</View>
				</View>
			</View>

			<View className="p-5 flex-1">
				{items.map((item: OrderItem, index: number) => (
					<View className="mb-5 flex-row" key={index}>
						<Text className={twMerge("text-xl font-bold mr-2.5 text-gray-800")}>
							{item.quantity}
						</Text>

						<View className="flex-1">
							<Text className="text-xl font-semibold text-gray-800 mb-2.5">
								{item.name}
							</Text>

							<View className="ml-2.5 flex-1">
								{/* Render rules selections */}
								{item.selections?.map((ruleSelection: any) => {
									return (
										<View key={ruleSelection.rule_id}>
											<Text className="text-base font-semibold text-gray-800 mt-2 mb-1">
												{ruleSelection.group_name}
											</Text>
											{ruleSelection.selections.map((selection: any) => (
												<Text
													key={selection.id}
													className="text-sm text-gray-500 mt-0.5">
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
										<Text className="text-base font-semibold text-gray-800 mt-2 mb-1">
											Removed Ingredients
										</Text>
										{item.components.map(
											(component: any, compIndex: number) => {
												if (component.quantity_servings === 0) {
													return (
														<Text
															key={compIndex}
															className="text-sm text-gray-500 mt-0.5">
															• {component.name}
														</Text>
													);
												}
												return null;
											},
										)}
									</View>
								)}

								{item.comments && (
									<Text className="text-base font-semibold text-gray-800 mt-2 mb-1">
										{"Comments from customer: " + item.comments}
									</Text>
								)}
							</View>
						</View>
					</View>
				))}
			</View>
			<View className="flex flex-row justify-between">
				<View className="justify-center items-center">
					{charges.reduce(
						(sum: number, charge: any) => sum + (charge.tip || 0),
						0,
					) > 0 && (
							<Text className="text-xl font-semibold text-gray-800 mt-2 mb-1 ml-4">
								{"Tip: $" +
									(
										charges.reduce(
											(sum: number, charge: any) => sum + (charge.tip || 0),
											0,
										) / 100
									).toFixed(2)}
							</Text>
						)}
				</View>

				<View>
					<Text className="text-3xl text-right m-5 font-bold text-gray-800">
						{"$" + (Number(total) / 100).toFixed(2)}
					</Text>
				</View>
			</View>
		</View>
	);
};
const styles = StyleSheet.create({
	shadow: {
		shadowColor: "rgba(75,75,100, 0.75)",
		shadowOffset: { width: 0, height: 4 },
		shadowRadius: 16,
		elevation: 10,
	},
});

export default OrderSummary;
