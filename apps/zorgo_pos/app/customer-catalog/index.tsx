import "../../global.css";
import { useState, useEffect, useRef, useCallback } from "react";
import {
	View,
	Text,
	TextInput,
	ScrollView,
	ActivityIndicator,
	Pressable,
	Keyboard,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import type { Href } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { CartStore, PromotionStore, useLocationStore } from "@zorgo/universal";
import type { Customer, Order } from "@zorgo/universal";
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
import CatalogMessage from "./components/catalogMessage";
import { twMerge } from "tailwind-merge";

export default function CustomerCatalog() {
	const { mode } = useLocalSearchParams<{ mode: "mid-order" | "checkout" }>();
	const setCustomer = CartStore((state) => state.setCustomer);
	const [name, setName] = useState("");
	const [phone, setPhone] = useState("");
	const [email, setEmail] = useState("");

	const customer = CartStore.getState().workingOrder.customer;
	const isCustomerSelected = customer.customer_id !== 0 && customer.first_name.trim();

	const [customers, setCustomers] = useState<Customer[]>(() => {
		return isCustomerSelected ? [customer] : [];
	});

	const [selected, setSelected] = useState<Customer | null>(() => {
		return isCustomerSelected ? customer : null;
	});

	const [pastOrders, setPastOrders] = useState<Order[]>([]);
	const cachedPastOrders = useRef<Record<number, Order[]>>({});

	const [isSearching, setIsSearching] = useState(false);
	const [isProceeding, setIsProceeding] = useState(false);
	const [isPastLoading, setIsPastLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);
	
	// if a database-backed customer is selected or if the name and phone are valid.
	const isValid =
		!!selected?.customer_id ||
		(name.trim().length > 2 || phone.trim().length > 2);

	const nameRef = useRef<TextInput>(null);
	const phoneRef = useRef<TextInput>(null);
	const selectedRef = useRef(selected);
	selectedRef.current = selected;

	const location = useLocationStore((state) => state.selectedLocation);
	const franchiseId =
		location?.franchise_id ?? useLocationStore((state) => state.franchiseId);

	const debouncedSearchKey = useDebounce(name + phone + email, 150);

	// search customers when the search key changes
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

	// Phone field is auto-focused via autoFocus on the TextInput itself
	// (see ./components/inputFields). A manual focus() on mount races the
	// Android screen transition and the IME request gets dropped.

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

	function handleNavigate() {
		if (mode === "mid-order") router.back();
		else router.replace("/payment" as Href);
	}

	const handleProceed = useCallback(async () => {
		Keyboard.dismiss();
		const nameParts = name.trim().split(/\s+/);

		// they already have a customer selected
		if (selected) {
			setCustomer(selected);
			handleNavigate();

			// both are there
		} else if (name.trim() && phone) {
			setIsProceeding(true);
			try {
				const created = await createCustomer({
					first_name: nameParts[0],
					last_name:
						nameParts.length > 1 ? nameParts[nameParts.length - 1] : undefined,
					phone: phone.replace(/\D/g, ""),
					email: email || undefined,
				});
				if (created) setCustomer(created);
				setIsProceeding(false);
				handleNavigate();
			} catch {
				setError("Couldn't create customer. Check your connection and try again.");
				setIsProceeding(false);
			}

			// phone is missing
		} else if (name.trim() || !phone) {
			openConfirmationModal({
				header: "Add a phone number?",
				subtitle:
					"A phone number is required for us to remember their order history!",
				confirm: {
					text: "Input Number",
					handle: () => {
						phoneRef.current?.focus();
					},
				},
				reject: {
					text: "Ignore & Proceed",
					handle: () => {
						console.log("SETTING NAME OVERRIDE TO", name.trim(), nameParts[0]);
						setCustomer({
							first_name: nameParts[0],
							last_name:
								nameParts.length > 1
									? nameParts[nameParts.length - 1]
									: undefined,
							phone: "",
							email: "",
						});
						handleNavigate();
					},
				},
				buttonLayout: "row",
			});

			// name is missing
		} else if (!name.trim() && phone) {
			openConfirmationModal({
				header: "Who should we save this as?",
				subtitle: "Enter a name to create a customer record.",
				confirm: { text: "Enter Name", handle: () => nameRef.current?.focus() },
				reject: { text: "Dismiss", handle: () => {} },
				buttonLayout: "row",
			});
		}
	}, [name, phone, email, selected, mode]);

	const handleSkip = useCallback(() => {
		setCustomer(CartStore.getState().getAnonCustomer());
		if (mode === "mid-order") { router.back(); return; }
		router.replace("/payment" as Href);
	}, [mode]);

	const applyReorder = useCallback(
		(pastOrder: Order) => {
			if (selected) setCustomer(selected);
			CartStore.getState().setCart({
				...CartStore.getState().workingOrder,
				items: pastOrder.items,
			});
			if (pastOrder.promo_code) {
				const promo = PromotionStore.getState().allPromotions.find(
					(p) => String(p.id) === pastOrder.promo_code,
				);
				if (promo) CartStore.getState().applyOrderPromotion(promo);
			}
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

	const statusMessage = error ? (
		<Text className="text-red-400 text-lg">{error}</Text>
	) : isSearching ? (
		<Text className="text-white/40 text-lg">Searching...</Text>
	) : customers.length > 0 ? (
		<Text className="text-white/40 text-lg">Results {customers.length}</Text>
	) : name && phone ? (
		<Text className="text-white/40 text-lg">
			{"No results for "}
			<Text className="font-semibold text-white/60">{name}</Text>
			{`. Click "${mode === "mid-order" ? "set customer" : "proceed"}" to create a new customer!`}
		</Text>
	) : name ? (
		<Text className="text-white/40 text-lg">
			{"No results for "}
			<Text className="font-semibold text-white/60">{name}</Text>
			{". Input a phone number to create a new customer!"}
		</Text>
	) : phone ? (
		<Text className="text-white/40 text-lg">
			{"No results for "}
			<Text className="font-semibold text-white/60">{phone}</Text>
			{". Input a name to create a new customer!"}
		</Text>
	) : null;

	return (
		<SafeAreaView edges={["top", "bottom"]} className="flex-1 bg-primaryBg">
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
								setError(null);
								clearSelection();
							}}
							onPhoneChange={(t) => {
								setPhone(t);
								setError(null);
								clearSelection();
							}}
							onEmailChange={(t) => {
								setEmail(t);
								setError(null);
								clearSelection();
							}}
							nameRef={nameRef}
							phoneRef={phoneRef}
						/>
						{statusMessage && (
							<CatalogMessage centered={customers.length === 0 && !isSearching}>
								{statusMessage}
							</CatalogMessage>
						)}
						<CustomerList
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
				isValid={isValid}
				isProceeding={isProceeding}
				onSkip={() => void handleSkip()}
				onProceed={() => void handleProceed()}
			/>
		</SafeAreaView>
	);
}
