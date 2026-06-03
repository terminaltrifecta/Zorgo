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
import CustomerList from "./components/customerList";
import PastOrderCard from "./components/pastOrderCard";
import CatalogFooter from "./components/catalogFooter";
import useCustomerCatalogStore from "./customerCatalogStore";
import { twMerge } from "tailwind-merge";

export default function CustomerCatalog() {
	const { mode } = useLocalSearchParams<{ mode: "mid-order" | "checkout" }>();
	const createPosOrder = useOrderStore((state) => state.createPosOrder);

	const nameInput = useCustomerCatalogStore((state) => state.nameInput);
	const phoneInput = useCustomerCatalogStore((state) => state.phoneInput);
	const emailInput = useCustomerCatalogStore((state) => state.emailInput);
	const customers = useCustomerCatalogStore((state) => state.customers);
	const selected = useCustomerCatalogStore((state) => state.selected);
	const pastOrdersByCustomerId = useCustomerCatalogStore(
		(state) => state.pastOrdersByCustomerId,
	);
	const loadingPastOrdersFor = useCustomerCatalogStore(
		(state) => state.loadingPastOrdersFor,
	);
	const setNameInput = useCustomerCatalogStore((state) => state.setNameInput);
	const setPhoneInput = useCustomerCatalogStore((state) => state.setPhoneInput);
	const setEmailInput = useCustomerCatalogStore((state) => state.setEmailInput);
	const setCustomers = useCustomerCatalogStore((state) => state.setCustomers);
	const setLastSearchKey = useCustomerCatalogStore(
		(state) => state.setLastSearchKey,
	);
	const setSelected = useCustomerCatalogStore((state) => state.setSelected);
	const clearSelection = useCustomerCatalogStore((state) => state.clearSelection);
	const setPastOrders = useCustomerCatalogStore((state) => state.setPastOrders);
	const setLoadingPastOrdersFor = useCustomerCatalogStore(
		(state) => state.setLoadingPastOrdersFor,
	);
	const hydrateFromCartCustomer = useCustomerCatalogStore(
		(state) => state.hydrateFromCartCustomer,
	);

	const [isSearching, setIsSearching] = useState(false);
	const [isProceeding, setIsProceeding] = useState(false);

	const nameRef = useRef<TextInput>(null);
	const phoneRef = useRef<TextInput>(null);

	const debouncedSearchKey = useDebounce(
		nameInput + phoneInput + emailInput,
		150,
	);

	const location = useLocationStore((state) => state.selectedLocation);
	const franchiseId =
		location?.franchise_id ?? useLocationStore((state) => state.franchiseId);

	const pastOrders =
		selected?.customer_id != null
			? (pastOrdersByCustomerId[selected.customer_id] ?? [])
			: [];
	const isPastLoading =
		selected?.customer_id != null &&
		loadingPastOrdersFor === selected.customer_id &&
		pastOrders.length === 0;

	useEffect(() => {
		const state = useCustomerCatalogStore.getState();
		const hasSession =
			state.selected != null ||
			state.nameInput.length > 0 ||
			state.phoneInput.length > 0 ||
			state.emailInput.length > 0 ||
			state.customers.length > 0;

		if (hasSession) return;

		const cartCustomer = CartStore.getState().workingOrder.customer;
		if (cartCustomer?.customer_id && cartCustomer.customer_id !== 0) {
			hydrateFromCartCustomer(cartCustomer);
		}
	}, [hydrateFromCartCustomer]);

	useEffect(() => {
		let cancelled = false;

		const search = async () => {
			const {
				nameInput: name,
				phoneInput: phone,
				emailInput: email,
				lastSearchKey,
				customers: cachedCustomers,
			} = useCustomerCatalogStore.getState();

			if (name.length < 2 && phone.length < 2 && email.length < 2) {
				setCustomers([]);
				setLastSearchKey("");
				setIsSearching(false);
				return;
			}

			const searchKey = name + phone + email;
			if (searchKey === lastSearchKey && cachedCustomers.length > 0) {
				setIsSearching(false);
				return;
			}

			setIsSearching(true);

			const foundCustomers = await searchCustomers({
				name,
				phone,
				email,
			});

			if (cancelled) return;

			setCustomers(foundCustomers);
			setLastSearchKey(searchKey);
			setIsSearching(false);
		};

		void search();

		return () => {
			cancelled = true;
		};
	}, [debouncedSearchKey, setCustomers, setLastSearchKey]);

	const loadPastOrders = useCallback(
		async (customerId: number) => {
			const { pastOrdersByCustomerId: cached, loadingPastOrdersFor: loadingFor } =
				useCustomerCatalogStore.getState();
			if (cached[customerId] || loadingFor === customerId) return;

			setLoadingPastOrdersFor(customerId);
			try {
				if (!franchiseId) {
					console.error("[loadPastOrders] No franchiseId found");
					setPastOrders(customerId, []);
					return;
				}
				const orders = await getCustomerOrders(customerId, {
					franchiseId,
				});
				setPastOrders(customerId, orders);
			} catch {
				setPastOrders(customerId, []);
			}
		},
		[franchiseId, setLoadingPastOrdersFor, setPastOrders],
	);

	useEffect(() => {
		if (!selected?.customer_id || !franchiseId) return;
		void loadPastOrders(selected.customer_id);
	}, [selected?.customer_id, franchiseId, loadPastOrders]);

	const onSelectCustomer = useCallback(
		async (customer: Customer) => {
			if (selected?.customer_id === customer.customer_id) {
				clearSelection();
				return;
			}

			setSelected(customer);
			if (customer.customer_id) {
				await loadPastOrders(customer.customer_id);
			}
		},
		[selected, clearSelection, loadPastOrders, setSelected],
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
		clearSelection();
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
	}, [mode, createPosOrder, clearSelection]);

	const applyReorder = useCallback(
		(pastOrder: Order) => {
			if (selected) {
				CartStore.getState().setCustomer(selected);
			}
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

			<View className="flex-1 pb-24">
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
			</View>

			<CatalogFooter
				mode={mode}
				isProceeding={isProceeding}
				onSkip={() => void handleSkip()}
				onProceed={() => void handleProceed()}
			/>
		</SafeAreaView>
	);
}