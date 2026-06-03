import "../../global.css";
import { useState, useEffect, useRef, useCallback } from "react";
import {
	View,
	Text,
	TextInput,
	ScrollView,
	ActivityIndicator,
	Pressable,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import type { Href } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { CartStore, useLocationStore } from "@zorgo/universal";
import type { Customer, Order } from "@zorgo/universal";
import useOrderStore from "@zorgo/universal/store/OrderStore";
import { getCustomerOrders } from "@zorgo/universal/utils/orderUtils";
import { searchCustomers } from "@zorgo/universal/utils/customerUtils";
import { openConfirmationModal } from "../components/ModalMounter";
import { useDebounce } from "../hooks/useDebounce";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";
import { NavArrowLeft } from "iconoir-react-native";
import InputFields from "./components/inputFields";
import SearchResults from "./components/searchResults";
import PastOrderCard from "./components/pastOrderCard";
import CatalogFooter from "./components/catalogFooter";
import { twMerge } from "tailwind-merge";

export default function CustomerCatalog() {
	const { mode } = useLocalSearchParams<{ mode: "mid-order" | "checkout" }>();
	const createPosOrder = useOrderStore((state) => state.createPosOrder);

	const [nameInput, setNameInput] = useState("");
	const [phoneInput, setPhoneInput] = useState("");
	const [emailInput, setEmailInput] = useState("");
	const [results, setResults] = useState<Customer[]>([]);
	const [selected, setSelected] = useState<Customer | null>(null);
	const [pastOrders, setPastOrders] = useState<Order[]>([]);
	const [isSearching, setIsSearching] = useState(false);
	const [isPastLoading, setIsPastLoading] = useState(false);
	const [isProceeding, setIsProceeding] = useState(false);

	const nameRef = useRef<TextInput>(null);
	const phoneRef = useRef<TextInput>(null);

	const debouncedSearch = useDebounce(nameInput + phoneInput + emailInput, 150);
	const showTwoCol = selected !== null;
	const franchiseId = useLocationStore((state) => state.franchiseId);

	useEffect(() => {
		if (
			nameInput.length >= 2 ||
			phoneInput.length >= 2 ||
			emailInput.length >= 2
		) {
			setIsSearching(true);
			searchCustomers({
				firstName: nameInput,
				phone: phoneInput,
				email: emailInput,
			})
				.then((r) => {
					setResults(r);
					setIsSearching(false);
				})
				.catch(() => setIsSearching(false));
		} else {
			setResults([]);
		}
	}, [debouncedSearch, nameInput, phoneInput, emailInput]);

	const clearSelection = useCallback(() => {
		setSelected(null);
		setPastOrders([]);
	}, []);

	const loadPastOrders = useCallback(async (customerId: number) => {
		setIsPastLoading(true);

		if (!franchiseId) {
			console.error("[loadPastOrders] No franchiseId found");
			return;
		}

		const orders = await getCustomerOrders(customerId, {
			franchiseId: franchiseId,
		});

		setPastOrders(orders);
		setIsPastLoading(false);
	}, []);

	const onSelectCustomer = useCallback(
		async (customer: Customer) => {
			if (selected?.customer_id === customer.customer_id) {
				clearSelection();
				return;
			}

			setSelected(customer);
			if (customer.customer_id) {
				await loadPastOrders(customer.customer_id);
			} else {
				setPastOrders([]);
			}
		},
		[selected, clearSelection, loadPastOrders],
	);

	const commitAndProceed = useCallback(
		async (customer: Customer) => {
			let toCommit = customer;

			if (!toCommit.customer_id && toCommit.first_name && toCommit.phone) {
				CartStore.getState().setCustomer(toCommit);
				const created = await CartStore.getState().createCustomer();
				if (created) toCommit = created;
			}

			CartStore.getState().setCustomer(toCommit);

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
		},
		[mode, createPosOrder],
	);

	const handleProceed = useCallback(async () => {
		const nameParts = nameInput.trim().split(/\s+/);
		const customerToSet: Customer = selected ?? {
			first_name: nameParts[0] ?? "",
			last_name: nameParts[1] ?? "",
			phone: phoneInput.replace(/\D/g, ""),
			email: emailInput || undefined,
		};

		if (
			mode === "checkout" &&
			!customerToSet.customer_id &&
			!customerToSet.phone
		) {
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
					handle: () => void commitAndProceed(customerToSet),
				},
				buttonLayout: "row",
			});
			return;
		}

		if (phoneInput && !selected && !nameInput.trim()) {
			openConfirmationModal({
				header: "Who should we save this as?",
				subtitle: "Enter a name to create a customer record.",
				confirm: { text: "Enter Name", handle: () => nameRef.current?.focus() },
				reject: {
					text: "Proceed Anonymously",
					handle: () =>
						void commitAndProceed({
							...customerToSet,
							first_name: "",
							last_name: "",
						}),
				},
				buttonLayout: "row",
			});
			return;
		}

		await commitAndProceed(customerToSet);
	}, [nameInput, phoneInput, emailInput, selected, mode, commitAndProceed]);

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

	const applyReorder = useCallback((pastOrder: Order) => {
		CartStore.getState().setCart({
			...CartStore.getState().workingOrder,
			items: pastOrder.items,
		});
		router.back();
	}, []);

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
				{selected ? (
					<AnimatedButton
						className="border-2 border-faintWhite rounded-xl px-4 py-2"
						onPress={clearSelection}>
						<Text className="text-base font-semibold text-white">Clear</Text>
					</AnimatedButton>
				) : (
					<View className="w-[72px]" />
				)}
			</View>

			<View className="flex-1 pb-24">
				<View
					className={twMerge(
						"flex-1 w-full",
						selected ? "flex-row" : "flex-col",
					)}>
					<View
						className={twMerge(
							"px-6 flex-col min-w-0",
							selected ? "w-2/3" : "w-full",
						)}>
						<InputFields
							nameInput={nameInput}
							phoneInput={phoneInput}
							emailInput={emailInput}
							onNameChange={(t) => {
								setNameInput(t);
								clearSelection();
							}}
							onPhoneChange={(t) => {
								setPhoneInput(t);
								clearSelection();
							}}
							onEmailChange={(t) => {
								setEmailInput(t);
								clearSelection();
							}}
							nameRef={nameRef}
							phoneRef={phoneRef}
						/>
						{selected && (
							<SearchResults
								results={results}
								isSearching={isSearching}
								selected={selected}
								onSelect={onSelectCustomer}
								onDeselect={clearSelection}
							/>
						)}
					</View>
					<View className="w-2/3 border-l border-faintWhite/20 px-5 min-w-0">
						{selected && (
							<>
								<View className="mb-4 pt-2">
									<Text className="text-white/40 text-xs font-semibold uppercase tracking-wide">
										Past Orders
									</Text>
									<Text className="text-white text-lg font-bold mt-0.5">
										{selected.first_name} {selected.last_name}
									</Text>
								</View>
								{isPastLoading ? (
									<ActivityIndicator color="white" style={{ marginTop: 24 }} />
								) : pastOrders.length === 0 ? (
									<Text className="text-white/30 text-sm mt-4">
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
							</>
						)}
					</View>
				</View>
			</View>

			<CatalogFooter
				isProceeding={isProceeding}
				onSkip={() => void handleSkip()}
				onProceed={() => void handleProceed()}
			/>
		</SafeAreaView>
	);
}
