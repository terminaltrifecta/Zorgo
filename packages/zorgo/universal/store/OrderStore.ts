import { create } from "zustand";
import { RealtimeChannel } from "@supabase/supabase-js";
import { persist, createJSONStorage } from "zustand/middleware";
import { endOfDay, formatISO, startOfDay, subHours } from "date-fns";
import { immer } from "zustand/middleware/immer";
import {
	OrderItem,
	Selection,
	Order,
	OrderComponent,
	RuleSelection,
} from "../interfaces";
import { supabase } from "../utils/supabase";
import { LocationStore } from ".";

interface OrderState {
	orders: Order[];
	location_id?: number;
	channel: RealtimeChannel | null; // Current realtime channel for receiving orders
	selectedDate: Date | null;
	unsubscribeSession?: () => void;

	addOrders: (orders: Order[]) => void;
	updateOrder: (order: Order) => void;
	sortOrders: (orders: Order[]) => Order[];

	clearOrders: () => void;
	setSelectedDate: (date: Date | null) => void;
	start: () => Promise<void>;

	buildOrderObjects: (order_ids: number[]) => Promise<Order[]>;

	fetchOrders: (location_id: number) => Promise<void>;

	orderListener: (location_id: number) => void;
	cleanup: () => void;

	completeOrder: (order_id: number) => Promise<void>;
}

const useOrderStore = create<OrderState>()(
	immer(
		persist(
			(set, get) => ({
				location_id: undefined,
				channel: null,
				selectedDate: null,
				orders: [],
				addOrders: (orders: Order[]) => {
					set((state) => ({ orders: [...state.orders, ...orders] }));
				},
				updateOrder: (order: Order) =>
					set((state) => ({
						orders: state.orders.map((o) =>
							o.order_id === order.order_id ? order : o
						),
					})),
				sortOrders: (orders: Order[]) => {
					// Sort by order_id descending first
					const sorted = [...orders].sort((a, b) => b.order_id - a.order_id);
					// Then separate by status: status 1 first, then the rest
					return [
						...sorted.filter((order) => order.order_status === 1),
						...sorted.filter((order) => order.order_status !== 1),
					];
				},
				clearOrders: () => set({ orders: [] }),

				start: async () => {
					const currentLocationId =
						LocationStore.getState().selectedLocation &&
						LocationStore.getState().selectedLocation!.location_id
							? LocationStore.getState().selectedLocation!.location_id
							: 0;

					set({ location_id: currentLocationId });

					get().clearOrders();

					console.log("currentLocationId", currentLocationId);
					console.log("fetching orders for location", currentLocationId);
					await get().fetchOrders(currentLocationId);

					get().orderListener(currentLocationId);
				},

				buildOrderObjects: async (order_ids: number[]): Promise<Order[]> => {
					try {
						const { data, error } = await supabase
							.from("orders")
							.select(
								`
                order_id,
                customer_id, 
                location_id,
                order_method,
                order_type_id,
                time_placed,
                time_requested,
                order_status,


                customers (
                    customer_id,
                    first_name,
                    last_name,
                    phone_number,
                    email
                ),
                    
                order_items (
                    order_item_id,
                    item_id,
                    quantity,
                    price_at_order,
                    order_id,
                    comments,
                    items (
                        item_id,
                        name,
                        price
                    ),

                    order_item_selected_items (
                    order_item_id,
                    rule_id,
                    item_id,
                    quantity,
                    upcharge_price,
                    items (
                      item_id,
                      name,
                      price
                    ),
                    item_rules (
                      rule_id,
                      group_name
                    )

                    ),
                    order_item_selected_components (
                      order_item_id,
                      rule_id,
                      component_id,
                      quantity,
					  upcharge_price,
                    
                    components (
                      id,
                      name
                    ),
                    
                    item_rules (
                      rule_id,
                      group_name
                    )
                  ),

                    order_item_components (
                      order_item_id,
                      component_id,
                      quantity_servings,
                      is_base,
                      components (
                        id,
                        name
                      )
                    )
                )
                `
							)
							.in("order_id", order_ids);

						if (error) {
							console.error("Supabase query error:", error);
							throw error;
						}

						if (!data || data.length === 0) {
							console.log("No orders found for the given order_ids");
							return [];
						}

						let orders = data.map((raw) => {
							const customer = Array.isArray(raw.customers)
								? raw.customers[0]
								: raw.customers;

							return {
								order_id: raw.order_id,
								customer: {
									customer_id: customer?.customer_id,
									first_name: customer?.first_name || "",
									last_name: customer?.last_name || "",
									phone: customer?.phone_number?.toString() || "",
									email: customer?.email,
								},
								location_id: raw.location_id,
								method_id: raw.order_method,
								type_id: raw.order_type_id,
								time_placed: raw.time_placed,
								time_requested: raw.time_requested,
								order_status: raw.order_status,

								// build order items
								items: (raw.order_items || []).map((item) => {
									const itemData = Array.isArray(item.items)
										? item.items[0]
										: item.items;

									// first return remove components. denote "no + "
									const removedComponents = (item.order_item_components || [])
										.filter((c: any) => c.quantity_servings === 0)
										.map((c: any) => {
											return {
												id: c.component_id,
												quantity_servings: c.quantity_servings,
												is_base: c.is_base,
												name: "No " + (c.components?.name ?? c.name ?? ""),
											} as OrderComponent;
										});

									// build components selected via rules
									// we want to group components of the same rule on the receipt
									const ruleComponentsByKey: Record<string, RuleSelection> = {};
									(item.order_item_selected_components || []).forEach((c: any) => {
										const group_name = c.item_rules?.group_name ?? "";
										const rule_id = c.rule_id ?? 0;
										const key = `${rule_id}:${group_name}`;

										if (!ruleComponentsByKey[key]) {
											ruleComponentsByKey[key] = {
												group_name,
												rule_id,
												selections: [],
											} as RuleSelection;
										}

										// Support both legacy array-shape and current join-row shape
										if (Array.isArray(c.components)) {
											ruleComponentsByKey[key].selections.push(
												...c.components.map((s: any) => {
													return {
														type: "component",
														id: s.id,
														quantity: s.quantity,
														name: s.name,
														upcharge: s.upcharge,
													} as Selection;
												})
											);
										} else if (c.components && typeof c.components === "object") {
											ruleComponentsByKey[key].selections.push({
												type: "component",
												id: c.components.id ?? c.component_id,
												quantity: c.quantity ?? 1,
												name: c.components.name ?? "",
												upcharge: c.upcharge_price ?? 0,
											} as Selection);
										}
									});
									const ruleComponents: RuleSelection[] =
										Object.values(ruleComponentsByKey);

									// build selected items i.e. part of combo dinners
									const ruleItemsByKey: Record<string, RuleSelection> = {};
									(item.order_item_selected_items || []).forEach((c: any) => {
										const group_name = c.item_rules?.group_name ?? "";
										const rule_id = c.rule_id ?? 0;
										const key = `${rule_id}:${group_name}`;

										if (!ruleItemsByKey[key]) {
											ruleItemsByKey[key] = {
												group_name,
												rule_id,
												selections: [],
											} as RuleSelection;
										}

										// Support both legacy array-shape and current join-row shape
										if (Array.isArray(c.items)) {
											ruleItemsByKey[key].selections.push(
												...c.items.map((s: any) => {
													return {
														type: "item",
														id: s.id,
														quantity: s.quantity,
														name: s.name,
														upcharge: s.upcharge,
													} as Selection;
												})
											);
										} else if (c.items && typeof c.items === "object") {
											ruleItemsByKey[key].selections.push({
												type: "item",
												id: c.items.item_id ?? c.item_id ?? c.items.id,
												quantity: c.quantity ?? 1,
												name: c.items.name ?? "",
												upcharge: c.upcharge_price ?? 0,
											} as Selection);
										}
									});
									const ruleItems: RuleSelection[] = Object.values(ruleItemsByKey);

									const selections: RuleSelection[] = [
										...ruleComponents,
										...ruleItems,
									];

									return {
										item_id: item.item_id,
										name: itemData?.name || "",
										price: item.price_at_order || itemData?.price,
										quantity: item.quantity,
										notes: item.comments,
										components: removedComponents,
										selections: selections,
									} as OrderItem;
								}),
							};
						});

						// sort the orders by order_id descending first
						orders = orders?.sort((a, b) => b.order_id - a.order_id) || [];
						orders = [
							// sort the orders by status_id so that 1 is first then the rest
							...orders.filter((order) => order.order_status === 1),
							...orders.filter((order) => order.order_status !== 1),
						];

						return orders;
					} catch (error) {
						console.error("Error getting orders:", error);
						console.error(
							"Full error details:",
							JSON.stringify(error, null, 2)
						);
						throw error;
					}
				},

				//fetches all orders for the selected location on the selected date
				fetchOrders: async (location_id: number) => {
					const selectedDate = get().selectedDate;
					console.log("selectedDate", selectedDate);

					let data;
					let error;
					// TODO: make it only select for that date

					if (selectedDate) {
						// Build UTC day boundaries for the selected calendar date (avoid local offset drift)
						const d = new Date(selectedDate);
						const startUTC = new Date(
							Date.UTC(
								d.getUTCFullYear(),
								d.getUTCMonth(),
								d.getUTCDate(),
								0,
								0,
								0,
								0
							)
						);
						const endUTC = new Date(
							Date.UTC(
								d.getUTCFullYear(),
								d.getUTCMonth(),
								d.getUTCDate(),
								23,
								59,
								59,
								999
							)
						);
						const startIso = startUTC.toISOString();
						const endIso = endUTC.toISOString();
						console.log("[OrderStore] Querying selected date range", {
							location_id,
							startIso,
							endIso,
						});

						const { data: dataTemp, error: errorTemp } = await supabase
							.from("orders")
							.select("order_id")
							.eq("location_id", location_id)
							.gte("time_placed", startIso)
							.lte("time_placed", endIso);

						data = dataTemp;
						console.log("[OrderStore] order ids (selected date)", data);
						error = errorTemp?.message;
					} else {
						const now = new Date();
						const startTime = subHours(now, 24);
						const startIso = startTime.toISOString();
						const endIso = now.toISOString();

						console.log("[OrderStore] Querying last 24h", {
							location_id,
							startIso,
							endIso,
						});

						const { data: dataTemp, error: errorTemp } = await supabase
							.from("orders")
							.select("order_id")
							.eq("location_id", location_id)
							.gte("time_placed", startIso)
							.lte("time_placed", endIso);
						data = dataTemp;
						error = errorTemp?.message;
					}

					if (error || !data || data.length === 0) {
						console.log("order query error", error);
					}

					const order_ids =
						data?.map((raw) => {
							return raw.order_id;
						}) || [];

					const orders = await get().buildOrderObjects(order_ids as number[]);

					set({ orders: orders });
				},

				orderListener: (location_id: number) => {
					const prevChannel = get().channel;
					if (prevChannel) {
						try {
							prevChannel.unsubscribe();
						} catch { }
					}
					console.log("orderListener", location_id);

					const channel = supabase.channel(`orders-changes-${location_id}`).on(
						"postgres_changes",
						{
							event: "*",
							schema: "public",
							table: "orders",
							filter: `location_id=eq.${location_id}`,
						},
						async (payload) => {
							console.log(
								"LISTENER TRIGGERED ================================="
							);
							console.log("orderListener", payload);
							console.log(
								"===================================================="
							);

							// set timeout so all ordered items can populate from backend

							await new Promise((resolve) => setTimeout(resolve, 10000));

							const order_row = (payload as any).new as Order | undefined;
							if (order_row?.order_id) {
								if (
									get().orders.some(
										(order) => order.order_id === order_row.order_id
									)
								) {
									console.log("Order already in store, skipping");
									return;
								} else {
									try {
										console.log(
											"building order objects for order",
											order_row.order_id
										);
										const newOrder = (
											await get().buildOrderObjects([order_row.order_id])
										)[0];

										if (!newOrder) {
											console.error(
												`[OrderStore] Failed to build order object for order #${order_row.order_id}`
											);
											return;
										}

										console.log(
											`[OrderStore] Successfully fetched order #${order_row.order_id}, adding to store`
										);
										const currentOrders = get().orders;
										const updatedOrders = [...currentOrders, newOrder];
										const sortedOrders = get().sortOrders(updatedOrders);

										// Use immer-style draft mutation for proper reactivity
										set((state) => {
											state.orders = sortedOrders;
										});
										console.log(
											`[OrderStore] Order #${order_row.order_id} added to store. Total orders: ${sortedOrders.length}`
										);
									} catch (error) {
										console.error(
											`[OrderStore] Error processing new order #${order_row.order_id}:`,
											error
										);
									}
								}
							}
						}
					);

					channel.subscribe();
					set({ channel });
				},

				cleanup: () => {
					const channel = get().channel;
					if (channel) {
						console.log("[OrderStore] Cleaning up channel");
						channel.unsubscribe();
						set({ channel: null });
					}
				},

				completeOrder: async (order_id: number) => {
					set((state) => ({
						orders: state.orders.map((order) =>
							order.order_id === order_id
								? { ...order, order_status: 2 }
								: order
						),
					}));
					try {
						const { data, error } = await supabase
							.from("orders")
							.update({ order_status: 2 })
							.eq("order_id", order_id);
					} catch (error) {
						console.log("error completing order", error);
					}
					const sortedOrders = get().sortOrders(get().orders);
					set({ orders: sortedOrders });
				},

				setSelectedDate: (date: Date | null) => {
					set({ selectedDate: date });
					if (get().location_id) {
						get().fetchOrders(get().location_id!);
					} else {
						console.log("ERROR: no location_id. Cannot fetch orders");
					}
					// replace the orders in the order store with the orders for the selected date
				},
			}),
			{
				name: "orders",
				storage: createJSONStorage(() => getStorage()),
				partialize: (state) => {
					return {
						orders: state.orders,
					};
				},
			}
		)
	)
);

function getStorage() {
	// Check if we're in a browser environment (web)
	// Using globalThis avoids needing DOM types in tsconfig
	const global = globalThis as any;
	if (
		typeof global.window !== "undefined" &&
		typeof global.window.localStorage !== "undefined"
	) {
		// Web - use localStorage (zustand's default)
		return global.window.localStorage;
	} else {
		// React Native - use AsyncStorage
		return require("@react-native-async-storage/async-storage").default;
	}
}

export const useGetOrders = () =>
	useOrderStore((state) => {
		// Only return orders that match the selected date (if any)
		const { orders, selectedDate } = state;

		if (!selectedDate) {
			return orders;
		}

		// Filter orders to only show those from the selected date
		return orders.filter((order) => {
			if (!order.time_placed) return false;
			const orderDate = new Date(order.time_placed);
			const selected = new Date(selectedDate);
			return (
				orderDate.getUTCFullYear() === selected.getUTCFullYear() &&
				orderDate.getUTCMonth() === selected.getUTCMonth() &&
				orderDate.getUTCDate() === selected.getUTCDate()
			);
		});
	});
export const useAddOrders = (orders: Order[]) =>
	useOrderStore.getState().addOrders(orders);
export const useUpdateOrder = (order: Order) =>
	useOrderStore.getState().updateOrder(order);
export const useClearOrders = () => useOrderStore.getState().clearOrders();
export const useCompleteOrder = (order_id: number) =>
	useOrderStore.getState().completeOrder(order_id);

export default useOrderStore;
