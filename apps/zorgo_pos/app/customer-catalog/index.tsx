import "../../global.css";
import { useState, useEffect, useRef, useCallback } from "react";
import {
	View,
	Text,
	TextInput,
	ScrollView,
	ActivityIndicator,
	Pressable,
	KeyboardAvoidingView,
	Platform,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import type { Href } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { CartStore, useLocationStore } from "@zorgo/universal";
import type { Customer, Order } from "@zorgo/universal";
import useOrderStore from "@zorgo/universal/store/OrderStore";
import { getCustomerOrders } from "@zorgo/universal/utils/orderUtils";
import {
	createCustomer,
	searchCustomers,
} from "@zorgo/universal/utils/customerUtils";
import { openConfirmationModal } from "../components/ModalMounter";
import { useDebounce } from "../hooks/useDebounce";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";
import { NavArrowLeft } from "iconoir-react-native";
import InputFields from "./components/inputFields";
import CustomerList from "./components/customerList";
import PastOrderCard from "./components/pastOrderCard";
import CatalogFooter from "./components/catalogFooter";
import { twMerge } from "tailwind-merge";

export default function CustomerCatalog() {
	const { mode } = useLocalSearchParams<{ mode: "mid-order" | "checkout" }>();
	const createPosOrder = useOrderStore((state) => state.createPosOrder);

	const [name, setName] = useState("");
	const [phone, setPhone] = useState("");
	const [email, setEmail] = useState("");

	const [customers, setCustomers] = useState<Customer[]>(() => {
		const c = CartStore.getState().workingOrder.customer;
		return c?.customer_id ? [c] : [];
	});
	const [selected, setSelected] = useState<Customer | null>(() => {
		const c = CartStore.getState().workingOrder.customer;
		return c?.customer_id ? c : null;
	});
	const [pastOrders, setPastOrders] = useState<Order[]>([]);
	const cachedPastOrders = useRef<Record<number, Order[]>>({});

	const [isSearching, setIsSearching] = useState(false);
	const [isProceeding, setIsProceeding] = useState(false);
	const [isPastLoading, setIsPastLoading] = useState(false);

	const nameRef = useRef<TextInput>(null);
	const phoneRef = useRef<TextInput>(null);
	const selectedRef = useRef(selected);
	selectedRef.current = selected;

	const location = useLocationStore((state) => state.selectedLocation);
	const franchiseId =
		location?.franchise_id ?? useLocationStore((state) => state.franchiseId);

	const debouncedSearchKey = useDebounce(name + phone + email, 150);

	useEffect(() => {
		if (name.length < 2 && phone.length < 2 && email.length < 2) {
			setCustomers(selectedRef.current ? [selectedRef.current] : []);
			setIsSearching(false);
			return;
		}
		let cancelled = false;
		setIsSearching(true);
		void searchCustomers({ name, phone, email }).then((found) => {
			if (cancelled) return;
			setCustomers(found);
			setIsSearching(false);
		});
		return () => {
			cancelled = true;
		};
	}, [debouncedSearchKey]);

	const clearSelection = useCallback(() => {
		setSelected(null);
		setPastOrders([]);
	}, []);

	const onSelectCustomer = useCallback(
		(customer: Customer) => {
			if (!customer.customer_id) {
				console.error(
					"[Customer Catalog] The selected customer has no customer_id",
				);
				return;
			}

			if (!franchiseId) {
				console.error(
					"[Customer Catalog] Cannot select customers with no franchsie ID",
				);
				return;
			}

			// if the customer is already selected, unselect them and clear past orders
			if (selected?.customer_id === customer.customer_id) {
				clearSelection();
				return;
			}

			// customer not selected, select and get their past orders
			setSelected(customer);
			setIsPastLoading(true);

			if (cachedPastOrders.current[customer.customer_id]) {
				setPastOrders(cachedPastOrders.current[customer.customer_id]);
				setIsPastLoading(false);
			} else {
				getCustomerOrders(customer.customer_id, { franchiseId })
					.then((orders) => {
						setPastOrders(orders);
						cachedPastOrders.current[customer.customer_id!] = orders;
						setIsPastLoading(false);
					})
					.catch(() => {
						setIsPastLoading(false);
					});
			}
		},
		[selected?.customer_id, clearSelection],
	);

	const handleProceed = useCallback(async () => {
		const nameParts = name.trim().split(/\s+/);
		let customer: Customer = selected ?? {
			first_name: nameParts[0] ?? "",
			last_name: nameParts[nameParts.length - 1] ?? "",
			phone: phone.replace(/\D/g, ""),
			email: email || undefined,
		};

		const commit = async () => {
			setIsProceeding(true);
			try {
				if (!customer.customer_id && customer.first_name && customer.phone) {
					const created = await createCustomer(customer);
					if (created) customer = created;
				}
				CartStore.getState().setCustomer(customer);
				if (mode === "mid-order") {
					router.back();
					return;
				}
				const orderId = await createPosOrder();
				router.replace(`/payment?orderId=${orderId}` as Href);
			} finally {
				setIsProceeding(false);
			}
		};

		if (!customer.phone) {
			openConfirmationModal({
				header: "Add a phone number?",
				subtitle:
					"A phone number is required for us to remember their order history!",
				confirm: {
					text: "Input Number",
					handle: () => phoneRef.current?.focus(),
				},
				reject: {
					text: "Ignore & Proceed",
					handle: () => void commit(),
				},
				buttonLayout: "row",
			});
			return;
		}

		if (!selected && !name.trim()) {
			openConfirmationModal({
				header: "Who should we save this as?",
				subtitle: "Enter a name to create a customer record.",
				confirm: { text: "Enter Name", handle: () => nameRef.current?.focus() },
				reject: { text: "Dismiss", handle: () => {} },
				buttonLayout: "row",
			});
			return;
		}

		await commit();
	}, [name, phone, email, selected, mode, createPosOrder]);

	const handleSkip = useCallback(async () => {
		CartStore.getState().setCustomer(CartStore.getState().getAnonCustomer());
		if (mode === "mid-order") {
			router.back();
			return;
		}
		setIsProceeding(true);
		try {
			const orderId = await createPosOrder();
			router.replace(`/payment?orderId=${orderId}` as Href);
		} finally {
			setIsProceeding(false);
		}
	}, [mode, createPosOrder]);

	const applyReorder = useCallback(
		(pastOrder: Order) => {
			if (selected) CartStore.getState().setCustomer(selected);
			CartStore.getState().setCart({
				...CartStore.getState().workingOrder,
				items: pastOrder.items,
			});
			router.back();
		},
		[selected],
	);

	const handleReorder = useCallback(
		(pastOrder: Order) => {
			const hasItems = CartStore.getState().workingOrder.items.length > 0;
			if (hasItems) {
				openConfirmationModal({
					header: "Replace your current cart?",
					subtitle: "Your current cart will be replaced.",
					confirm: {
						text: "Apply Past Order",
						handle: () => applyReorder(pastOrder),
						variant: "destructive",
					},
					reject: { text: "Cancel", handle: () => {} },
					buttonLayout: "row",
				});
			} else {
				applyReorder(pastOrder);
			}
		},
		[applyReorder],
	);

	return (
		<SafeAreaView edges={["top", "bottom"]} className="flex-1 bg-primaryBg">
			<KeyboardAvoidingView
				behavior={Platform.OS === "ios" ? "padding" : "height"}
				className="flex-1">
				<View className="flex-row items-center justify-between px-6 py-4">
					<View className="flex-row items-center gap-4">
						<Pressable
							onPress={() => router.back()}
							className="w-9 h-9 border-2 border-faintWhite rounded-xl items-center justify-center"
							hitSlop={8}>
							<NavArrowLeft
								width={16}
								height={16}
								color="rgba(255,255,255,0.7)"
								strokeWidth={2}
							/>
						</Pressable>
						<Text className="text-2xl font-bold text-white">Customer</Text>
					</View>
					<AnimatedButton
						className="border-2 border-faintWhite rounded-xl px-4 py-2"
						onPress={clearSelection}>
						<Text className="text-base font-semibold text-white">Clear</Text>
					</AnimatedButton>
				</View>

				<ScrollView
					className="flex-1"
					keyboardShouldPersistTaps="handled"
					contentContainerStyle={{ flexGrow: 1 }}>
					<View
						className={twMerge(
							"flex-1 w-full",
							selected ? "flex-row" : "flex-col",
						)}>
						<View
							className={twMerge(
								"flex-1 px-6 flex-col min-w-0",
								selected ? "w-2/3" : "w-full",
							)}>
							<InputFields
								nameInput={name}
								phoneInput={phone}
								emailInput={email}
								onNameChange={(t) => {
									setName(t);
									clearSelection();
								}}
								onPhoneChange={(t) => {
									setPhone(t);
									clearSelection();
								}}
								onEmailChange={(t) => {
									setEmail(t);
									clearSelection();
								}}
								nameRef={nameRef}
								phoneRef={phoneRef}
							/>
							<CustomerList
								name={name}
								mode={mode}
								phone={phone}
								customers={customers}
								isSearching={isSearching}
								selected={selected}
								onSelect={onSelectCustomer}
								onDeselect={clearSelection}
							/>
						</View>
						{selected && (
							<View className="w-1/3 border-l border-faintWhite/20 px-5 min-w-0">
								<View className="mb-4 pt-2">
									<Text className="text-white/40 font-semibold tracking-wide">
										Past Orders
									</Text>
									<Text className="text-white text-lg font-bold mt-0.5">
										{selected.first_name} {selected.last_name}
									</Text>
								</View>
								{isPastLoading ? (
									<ActivityIndicator color="white" />
								) : pastOrders.length === 0 ? (
									<Text className="text-white/30 text-sm">
										No past orders found.
									</Text>
								) : (
									<ScrollView showsVerticalScrollIndicator={false}>
										{pastOrders.map((order) => (
											<PastOrderCard
												key={order.order_id}
												order={order}
												onReorder={() => handleReorder(order)}
											/>
										))}
									</ScrollView>
								)}
							</View>
						)}
					</View>
				</ScrollView>

				<CatalogFooter
					mode={mode}
					isProceeding={isProceeding}
					onSkip={() => void handleSkip()}
					onProceed={() => void handleProceed()}
				/>
			</KeyboardAvoidingView>
		</SafeAreaView>
	);
}
