import "../../global.css";
import type { ReactNode } from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
	Text,
	View,
	Pressable,
	ActivityIndicator,
	Modal,
	Alert,
	InteractionManager,
	type ViewStyle,
} from "react-native";
import { router, usePathname, type Href } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { twMerge } from "tailwind-merge";
import {
	Plus,
	Calendar,
	Home,
	Wrench,
	Filter,
	Cutlery,
	HomeTable,
	MapPin,
} from "iconoir-react-native";

import AgentAlerts from "./AgentAlerts";
import useOrderStore from "@zorgo/universal/store/OrderStore";
import {
	CartStore,
	MenuStore,
	TableStore,
	useLocationStore,
} from "@zorgo/universal";
import { ORDER_STORE_CONSTANTS } from "@zorgo/universal/constants";
import { isDeliveryAvailable } from "@zorgo/universal/franchiseFeatureConfigs";
import {
	calculateOrderSubtotal,
	resolveCartDiscount,
} from "@zorgo/universal/utils/priceUtils";
import useCashStore from "@zorgo/native/store/CashStore";
import { usePosOrderActions } from "../hooks/usePosOrderActions";
import { useIsDefaultFilters, useOrderFilters } from "../hooks/useOrderFilters";
import {
	openConfirmationModal,
	openFilterResetPromptModal,
	openOrderFilterModal,
	openTableSelectorModal,
	openDeliveryAddressModal,
} from "./ModalMounter";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";
import { openRegister, printKitchenTicket } from "@zorgo/native/store/PrinterStore";
import useDeviceSettingsStore from "@zorgo/universal/store/DeviceSettingsStore";
import type { PosDeviceSettings } from "@zorgo/universal/schemas/deviceSettingsSchemas";
import type { Employee } from "@zorgo/universal/interfaces";
import { OpenDrawerModal } from "../(tabs)/settings/_components/cash/OpenDrawerModal";

const NAV_ICON = {
	color: "white" as const,
	strokeWidth: 2 as const,
	width: 24,
	height: 24,
};

// --- shared building blocks ---

type BottomNavButtonProps = {
	children: ReactNode;
	className?: string;
	outerStyle?: ViewStyle;
	onPress?: () => void;
	disabled?: boolean;
	/** `pressable` preserves RN Pressable behavior (loading / disabled) for parity with existing UI. */
	variant?: "animated" | "pressable";
};

function BottomNavButton({
	children,
	className,
	outerStyle,
	onPress,
	disabled,
	variant = "animated",
}: BottomNavButtonProps) {
	if (variant === "pressable") {
		return (
			<Pressable
				className={className}
				onPress={onPress}
				disabled={disabled}
				style={outerStyle}>
				{children}
			</Pressable>
		);
	}

	const node = (
		<AnimatedButton
			className={className}
			style={outerStyle}
			onPress={disabled ? undefined : onPress}>
			{children}
		</AnimatedButton>
	);
	if (disabled) {
		return <View pointerEvents="none">{node}</View>;
	}
	return node;
}

const TabSelect = <T,>({
	selected,
	options,
	onSelect,
}: {
	selected: T;
	options: { label: string; value: T }[];
	onSelect: (value: T) => void;
}) => {
	return (
		<View
			className="flex-row items-center justify-center bg-darkerBg rounded-xl border-2 border-faintWhite overflow-hidden"
			style={{ elevation: 5 }}>
			{options.map(({ label, value }) => (
				<AnimatedButton
					key={label}
					onPress={() => onSelect(value)}
					toggled={selected === value}
					className={twMerge(
						"px-5 py-3 rounded-lg items-center justify-center",
						selected === value && "bg-primary",
					)}>
					<Text
						className={twMerge(
							"text-white text-xl font-semibold opacity-50",
							selected === value && "opacity-100",
						)}>
						{label}
					</Text>
				</AnimatedButton>
			))}
		</View>
	);
};

function NavbarNavLink({
	href,
	label,
	icon,
	active,
	onNavigate,
}: {
	href: string;
	label: string;
	icon: ReactNode;
	active: boolean;
	onNavigate: (page: string) => void;
}) {
	return (
		<Pressable
			className="flex-row items-center gap-2"
			onPress={() => onNavigate(href)}>
			{icon}
			<Text
				className={twMerge(
					"text-[rgba(255,255,255,0.5)] text-2xl",
					active && "text-white",
				)}>
				{label}
			</Text>
		</Pressable>
	);
}

// --- page-specific toolbars ---

function getEmployeeDisplayLabel(employee: Employee): string {
	const display = employee.display_name?.trim();
	if (display) {
		return display;
	}
	const name = `${employee.first_name} ${employee.last_name}`.trim();
	return name || "Employee";
}

const MenuPageButtons = () => {
	const [isOpeningDrawer, setIsOpeningDrawer] = useState(false);
	const [waitingForDrawerSession, setWaitingForDrawerSession] = useState(false);
	const {
		handleAddOrderAndPay,
		isCreateOrder,
		saveModifiedOrder,
		refundOvercharge,
		isSavingModification,
	} = usePosOrderActions();
	const workingOrder = CartStore((s) => s.workingOrder);
	const customer = workingOrder.customer;
	const editStatus = CartStore((state) => state.status);
	const requireTableForDineIn = useDeviceSettingsStore(
		(s) => (s.settings as PosDeviceSettings | null)?.requireTableForDineIn,
	);
	const selectedPromotion = CartStore((state) => state.selectedPromotion);
	const hasMeaningfulEditChanges = CartStore((state) =>
		state.hasMeaningfulEditChanges(),
	);
	const hasCustomer = !!(customer?.first_name || customer?.customer_id);
	const orderTypeId =
		workingOrder.type_id ?? ORDER_STORE_CONSTANTS.ORDER_TYPE.DINE_IN;
	const deliveryAddress = workingOrder.delivery_address;

	// No coordinates or no configured radius means nothing to bias toward — send none
	// rather than inventing a default the rest of the system doesn't share.
	const selectedLocation = useLocationStore((state) => state.selectedLocation);

	// Phone-in delivery: the staff member takes the address, so catering-only
	// franchises still get the tab when the cart is a catering order.
	const deliveryConfig = MenuStore((state) => state.franchiseDeliveryConfig);
	const canDeliver = isDeliveryAvailable(deliveryConfig, {
		isCatering: workingOrder.is_catering ?? false,
		deliveryPaused: selectedLocation?.delivery_paused,
	});

	const radiusMiles = deliveryConfig.max_delivery_radius_miles;
	const placesBias = useMemo(() => {
		if (selectedLocation?.lat == null || selectedLocation?.lng == null) return null;
		if (radiusMiles == null) return null;
		return { lat: selectedLocation.lat, lng: selectedLocation.lng, radiusMiles };
	}, [selectedLocation?.lat, selectedLocation?.lng, radiusMiles]);

	const orderTypeOptions = useMemo(
		() => [
			{ label: "To Go", value: ORDER_STORE_CONSTANTS.ORDER_TYPE.TAKEOUT },
			{ label: "Dine In", value: ORDER_STORE_CONSTANTS.ORDER_TYPE.DINE_IN },
			// Kept for an order that is already delivery even if the franchise has since
			// turned it off — otherwise the tab bar shows nothing selected, and silently
			// converting the order to takeout would be worse.
			...(canDeliver ||
			orderTypeId === ORDER_STORE_CONSTANTS.ORDER_TYPE.DELIVERY
				? [
						{
							label: "Delivery",
							value: ORDER_STORE_CONSTANTS.ORDER_TYPE.DELIVERY,
						},
					]
				: []),
		],
		[canDeliver, orderTypeId],
	);

	const tableNumber = workingOrder.table_number;

	const selectedTable = TableStore((state) =>
		state.tables.find((t) => t.table_number === tableNumber),
	);
	const tableDisplay = selectedTable
		? (selectedTable.label || String(selectedTable.table_number))
		: undefined;

	const subtotal = useMemo(
		() => calculateOrderSubtotal({ order: workingOrder }),
		[workingOrder],
	);

	const { discount } = useMemo(
		() =>
			resolveCartDiscount(
				{
					items: workingOrder.items,
					location_id: workingOrder.location_id,
					method_id: workingOrder.method_id,
				} as any,
				selectedPromotion,
			),
		[
			selectedPromotion,
			workingOrder.items,
			workingOrder.location_id,
			workingOrder.method_id,
		],
	);

	const discountedSubtotal = subtotal - discount;
	const discounted = discount > 0;

	useEffect(() => {
		if (CartStore.getState().workingOrder.type_id == null) {
			CartStore.getState().setOrderType(
				ORDER_STORE_CONSTANTS.ORDER_TYPE.DINE_IN,
			);
		}
	}, []);

	const activeSessionId = useCashStore((state) => state.activeSessionId);
	const cashSessionsEnabled = useCashStore(
		(state) => state.cashSessionsEnabled,
	);
	const openSession = useCashStore((state) => state.openSession);
	const defaultStartingCash = useCashStore(
		(state) => state.defaultStartingCash,
	);
	const selectedLocationId = useLocationStore(
		(state) => state.selectedLocation?.location_id,
	);

	const checkoutDisabled =
		editStatus === "editing"
			? workingOrder.items.length === 0 ||
				isSavingModification ||
				!hasMeaningfulEditChanges
			: workingOrder.items.length === 0 || isCreateOrder;

	const handleOpenDrawerSession = useCallback(
		async (startingCash: number) => {
			if (!selectedLocationId) {
				return;
			}

			setIsOpeningDrawer(true);
			try {
				await openSession(selectedLocationId, startingCash);
				const openedSessionId = useCashStore.getState().activeSessionId;
				if (!openedSessionId) {
					return;
				}

				if (waitingForDrawerSession) {
					setWaitingForDrawerSession(false);
					await handleAddOrderAndPay();
				}
			} finally {
				setIsOpeningDrawer(false);
			}
		},
		[
			waitingForDrawerSession,
			handleAddOrderAndPay,
			openSession,
			selectedLocationId,
		],
	);

	const handleContinue = useCallback(() => {
		if (editStatus === "editing") {
			const run = async () => {
				try {
					const cartOrder = CartStore.getState().workingOrder;
					const previousTotal = useOrderStore
						.getState()
						.orders.find((o) => o.order_id === cartOrder.order_id)?.total;

					const result = await saveModifiedOrder();
					CartStore.getState().finishEdit();

					if (result.diff.items.length > 0) {
						printKitchenTicket(result.order);
					}

					if (
						previousTotal !== undefined &&
						result.order.total !== undefined &&
						result.order.total < previousTotal
					) {
						const refundAmount = (
							(previousTotal - result.order.total) /
							100
						).toFixed(2);
						Alert.alert(
							"Refund available",
							`This order was overpaid by $${refundAmount}. Issue a refund?`,
							[
								{ text: "Not now", style: "cancel" },
								{
									text: "Refund",
									onPress: () => {
										void refundOvercharge(result.order.order_id);
									},
								},
							],
						);
					}

					router.navigate("/" as any);
				} catch (error: any) {
					Alert.alert(
						"Unable to save order",
						error?.message ?? "Please try again.",
					);
				}
			};

			void run();
			return;
		}

		if (cashSessionsEnabled && !activeSessionId) {
			setWaitingForDrawerSession(true);
			return;
		}
		// Unlike the table requirement, this isn't device-configurable: a delivery
		// order without an address cannot be fulfilled.
		if (
			orderTypeId === ORDER_STORE_CONSTANTS.ORDER_TYPE.DELIVERY &&
			!deliveryAddress
		) {
			openDeliveryAddressModal({
				bias: placesBias,
				onConfirm: (address, coords) => {
					CartStore.getState().setDeliveryAddress(address, coords);
					void handleAddOrderAndPay();
				},
			});
			return;
		}
		if (
			requireTableForDineIn &&
			orderTypeId === ORDER_STORE_CONSTANTS.ORDER_TYPE.DINE_IN &&
			!tableDisplay
		) {
			openTableSelectorModal(() => void handleAddOrderAndPay());
			return;
		}
		if (!hasCustomer) {
			router.push("/customer-catalog?mode=checkout" as Href);
			return;
		}
		void handleAddOrderAndPay();
	}, [
		editStatus,
		hasCustomer,
		tableDisplay,
		orderTypeId,
		deliveryAddress,
		placesBias,
		activeSessionId,
		handleAddOrderAndPay,
		saveModifiedOrder,
		refundOvercharge,
	]);

	return (
		<>
			<OpenDrawerModal
				visible={waitingForDrawerSession && !activeSessionId}
				defaultAmount={defaultStartingCash}
				onConfirm={handleOpenDrawerSession}
				onClose={() => setWaitingForDrawerSession(false)}
				loading={isOpeningDrawer}
				requireAction
			/>

			<View className="flex-row items-center gap-4 flex-1 justify-end">
				<BottomNavButton
					className={twMerge(
						"flex-row border-2 border-faintWhite justify-center items-center p-3 px-5 rounded-xl",
						isOpeningDrawer && "opacity-50",
					)}
					onPress={() => openRegister()}>
					<Text className="text-xl font-semibold text-white">Open Drawer</Text>
				</BottomNavButton>

				<TabSelect
					selected={orderTypeId}
					options={orderTypeOptions}
					onSelect={(id) => CartStore.getState().setOrderType(id)}
				/>
				{orderTypeId === ORDER_STORE_CONSTANTS.ORDER_TYPE.DELIVERY &&
					editStatus !== "editing" && (
						<BottomNavButton
							className={twMerge(
								"flex-row border-2 border-faintWhite justify-center items-center gap-2 p-3 px-4 rounded-xl",
								deliveryAddress && "bg-primary",
							)}
							onPress={() =>
								openDeliveryAddressModal({
									initialAddress: deliveryAddress,
									bias: placesBias,
									onConfirm: (address, coords) =>
										CartStore.getState().setDeliveryAddress(address, coords),
								})
							}>
							<MapPin color="white" strokeWidth={2} width={20} height={20} />
							<Text
								numberOfLines={1}
								className="text-base font-semibold text-white max-w-40">
								{deliveryAddress ?? "Add address"}
							</Text>
						</BottomNavButton>
					)}
				{orderTypeId === ORDER_STORE_CONSTANTS.ORDER_TYPE.DINE_IN &&
					editStatus !== "editing" && (
					<BottomNavButton
						className={twMerge(
							"flex-row border-2 border-faintWhite justify-center items-center gap-2 p-3 px-4 rounded-xl",
							tableNumber && "bg-primary",
						)}
						onPress={() => openTableSelectorModal(() => {})}>
						<HomeTable color="white" strokeWidth={2} width={20} height={20} />
						{tableDisplay && (
							<Text className="text-base font-semibold text-white">
								{tableDisplay}
							</Text>
						)}
					</BottomNavButton>
				)}
				<BottomNavButton
					className={twMerge(
						"flex-row border-2 border-faintWhite justify-center items-center gap-4 p-3 px-5 rounded-xl bg-primary",
						checkoutDisabled && "opacity-20",
					)}
					onPress={handleContinue}
					disabled={checkoutDisabled}>
					<>
						<Text className="text-xl font-semibold text-primaryText">
							{editStatus === "editing" ? "Save Changes" : "Continue"}
						</Text>
						<View className="flex-col items-end ml-2.5">
							<Text
								className={twMerge(
									"text-primaryText",
									discounted
										? "line-through opacity-60 text-sm"
										: "font-semibold text-base",
								)}>
								${(subtotal / 100).toFixed(2)}
							</Text>
							{discounted && (
								<Text className="text-xl font-semibold text-primaryText">
									${(discountedSubtotal / 100).toFixed(2)}
								</Text>
							)}
						</View>
					</>
				</BottomNavButton>
			</View>
			<Modal
				transparent
				animationType="none"
				visible={isCreateOrder || isSavingModification}>
				<View
					className="flex-1 items-center justify-center"
					style={{ backgroundColor: "rgba(0,0,0,0.6)" }}>
					<ActivityIndicator size="large" color="white" />
				</View>
			</Modal>
		</>
	);
};

const OrderPageButtons = () => {
	const isDefault = useIsDefaultFilters();
	const reset = useOrderFilters((s) => s.reset);
	const [timerKey, setTimerKey] = useState(0);

	useEffect(() => {
		if (isDefault) return;
		const idleTimer = setTimeout(() => {
			openFilterResetPromptModal({
				onDismiss: () => setTimerKey((k) => k + 1),
				onReset: reset,
			});
		}, 45_000);
		return () => clearTimeout(idleTimer);
	}, [isDefault, timerKey, reset]);

	return (
		<View className="flex-row items-center justify-end gap-3">
			{!isDefault && (
				<BottomNavButton
					className="h-14 px-4 rounded-xl items-center justify-center border-2 border-faintWhite"
					onPress={reset}>
					<Text className="text-white text-lg font-semibold">Reset</Text>
				</BottomNavButton>
			)}
			<BottomNavButton
				className="gap-2 bg-primary flex h-14 rounded-xl items-center justify-center flex-row border-2 border-faintWhite shrink-0 w-[50px]"
				onPress={openOrderFilterModal}>
				<Filter {...NAV_ICON} />
			</BottomNavButton>
		</View>
	);
};

// default buttons regardless of state
export default function BottomNavbar() {
	const activePage = usePathname();
	const editStatus = CartStore((state) => state.status);
	// Only run the deepEqual-based check while actually editing; otherwise this
	// selector would fire a deepEqual on every CartStore update.
	const hasMeaningfulEditChanges = CartStore((state) =>
		state.status === "editing" ? state.hasMeaningfulEditChanges() : false,
	);

	const handlePageChange = useCallback(
		(page: string) => {
			if (
				activePage === "/menu" &&
				editStatus === "editing" &&
				hasMeaningfulEditChanges &&
				page !== "/menu"
			) {
				openConfirmationModal({
					header: "Discard changes to this modified order?",
					subtitle: "Changes to this order will be lost.",
					confirm: {
						text: "Discard",
						variant: "destructive",
						dismissMode: "close",
						handle: () => {
							CartStore.getState().cancelEdit(true);
							router.navigate(page as any);
						},
					},
					reject: {
						text: "Keep Editing",
						handle: () => {},
					},
					buttonLayout: "row",
				});
				return;
			}
			if (
				activePage === "/menu" &&
				editStatus === "editing" &&
				page !== "/menu"
			) {
				CartStore.getState().cancelEdit(true);
			}
			router.navigate(page as any);
		},
		[activePage, editStatus, hasMeaningfulEditChanges],
	);

	const onMenu = activePage === "/menu";
	const onHome = activePage === "/";
	const onInventory = activePage === "/inventory";

	return (
		<SafeAreaView edges={["bottom"]} className="bg-darkerBg">

			<View className="px-4 flex-row gap-4 p-3 md:py-6 bg-darkerBg border-t border-faintWhite">
				<View className="flex-row items-center gap-8 ml-4 shrink-0">
					<AgentAlerts />
					<NavbarNavLink
						href="/settings"
						label="Settings"
						icon={<Wrench {...NAV_ICON} />}
						active={activePage === "/settings"}
						onNavigate={handlePageChange}
					/>
				<NavbarNavLink
					href="/"
					label="Home"
					icon={<Home {...NAV_ICON} />}
					active={onHome}
					onNavigate={handlePageChange}
				/>
				{/* <NavbarNavLink
						href="/inventory"
						label="Prep"
						icon={<Cutlery {...NAV_ICON} />}
						active={onInventory}
						onNavigate={handlePageChange}
					/> */}
				</View>

				<View className="flex-1 flex-row items-center justify-end gap-4 min-w-0">
					{onMenu && <MenuPageButtons />}
					{onHome && (
						<>
							<OrderPageButtons />
							<BottomNavButton
								className={twMerge(
									"gap-2 bg-primary flex h-14 rounded-xl items-center justify-center flex-row border-2 border-faintWhite shrink-0 w-[150px]",
								)}
								onPress={() => {
									// Navigate first so the transition starts immediately, then
									// run the heavy resetOrder() once the interaction settles to
									// keep the button feeling instant on low-end devices.
									handlePageChange("/menu");
									InteractionManager.runAfterInteractions(() => {
										CartStore.getState().resetOrder();
									});
								}}>
								<Plus {...NAV_ICON} strokeWidth={3} />
								<Text className="font-bold text-center text-xl text-white">
									New Order
								</Text>
							</BottomNavButton>
						</>
					)}
				</View>
			</View>
		</SafeAreaView>
	);
}
