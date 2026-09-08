import { View, Pressable, StyleSheet, type ViewStyle } from "react-native";
import { useLayoutEffect } from "react";
import Animated, {
	useAnimatedStyle,
	useSharedValue,
	withTiming,
} from "react-native-reanimated";
import {
	useModalStore,
	type ModalInstance,
} from "@zorgo/universal/store/ModalStore";
import ItemCustomizationModal from "./modals/ItemCustomizationModal";
import ConfirmationModal from "./modals/ConfirmationModal";
import PromoCatalogModal, {
	PromoCatalogModalProps,
} from "./modals/PromoCatalogModal";
import { MenuItem, OrderItem, Promotion } from "@zorgo/universal/interfaces";
import type { ConfirmationModalProps } from "@zorgo";
import Receipt from "@zorgo/native/components/Receipt";
import CustomAmountInputModal from "./modals/CustomAmountInputModal";
import NewOrderModal from "./modals/NewOrderModal";
import {
	CartStore,
	ReceiptStore,
	calculatePromoDiscount,
} from "@zorgo/universal";
import BackButton from "./BackButton";
import { OrderInfoContent, RefundContent, TimeEditContent } from "./modals/OrderInfoModal";
import OrderFilterModal from "./modals/OrderFilterModal";
import OrderFilterCalendarContent from "./modals/OrderFilterCalendarContent";
import FilterResetPromptModal from "./modals/FilterResetPromptModal";
import { Order } from "@zorgo";
import TableSelectorModal from "./modals/TableSelectorModal";
import DeliveryAddressModal from "./modals/DeliveryAddressModal";
import type { Coordinates } from "@zorgo/universal/utils/orderUtils";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const DIALOG_ANIMATION_MS = 100;

function AnimatedDialogBackdrop({ onPress }: { onPress: () => void }) {
	const opacity = useSharedValue(0);

	useLayoutEffect(() => {
		opacity.value = 0;
		opacity.value = withTiming(0.6, { duration: DIALOG_ANIMATION_MS });
	}, [opacity]);

	const animatedStyle = useAnimatedStyle(() => ({
		opacity: opacity.value,
	}));

	return (
		<AnimatedPressable
			style={[StyleSheet.absoluteFill, { backgroundColor: "#000" }, animatedStyle]}
			onPress={onPress}
		/>
	);
}

function AnimatedDialogCard({
	cardStyle,
	onPress,
	children,
}: {
	cardStyle: ViewStyle;
	onPress: (e: { stopPropagation: () => void }) => void;
	children: React.ReactNode;
}) {
	const scale = useSharedValue(0.97);
	const opacity = useSharedValue(25);

	useLayoutEffect(() => {
		scale.value = 0.97;
		opacity.value = 25;
		scale.value = withTiming(1, { duration: DIALOG_ANIMATION_MS });
		opacity.value = withTiming(1, { duration: DIALOG_ANIMATION_MS });
	}, [opacity, scale]);

	const animatedStyle = useAnimatedStyle(() => ({
		transform: [{ scale: scale.value }],
		opacity: opacity.value,
	}));

	return (
		<AnimatedPressable
			className="bg-darkerBg rounded-2xl border-2 border-[rgba(255,255,255,0.25)] overflow-hidden"
			style={[cardStyle, animatedStyle]}
			onPress={onPress}
		>
			{children}
		</AnimatedPressable>
	);
}

interface ModalConfig {
	title?: string;
	Component: React.ComponentType<any>;
	/** Controls dialog card sizing. "compact" auto-sizes to content (max 480px). "calendar" uses 50% width. Default fills 80%×80%. */
	dialogSize?: "compact" | "calendar";
}

const MODAL_CONFIG: Record<string, ModalConfig> = {
	ITEM_CUSTOMIZATION_MODAL: {
		title: "Any modifications?",
		Component: ItemCustomizationModal,
	},

	CUSTOM_AMOUNT_MODAL: {
		title: "Enter Amount",
		Component: CustomAmountInputModal,
	},
	ORDER_INFO: {
		Component: OrderInfoContent,
	},
	ORDER_REFUND: {
		Component: RefundContent,
	},
	ORDER_TIME_EDIT: {
		Component: TimeEditContent,
	},
	NEW_ORDER_MODAL: {
		Component: NewOrderModal,
	},
	CONFIRMATION_MODAL: {
		Component: ConfirmationModal,
		dialogSize: "compact",
	},
	ORDER_FILTER: {
		Component: OrderFilterModal,
		dialogSize: "compact",
	},
	ORDER_FILTER_CALENDAR: {
		Component: OrderFilterCalendarContent,
		dialogSize: "calendar",
	},
	PROMO_CATALOG_MODAL: {
		title: "Select Promotion",
		Component: PromoCatalogModal,
	},
	TABLE_SELECTOR_MODAL: {
		Component: TableSelectorModal,
	},
	DELIVERY_ADDRESS_MODAL: {
		Component: DeliveryAddressModal,
		dialogSize: "compact",
	},
	FILTER_RESET_PROMPT: {
		Component: FilterResetPromptModal,
		dialogSize: "compact",
	},
};

function getDialogCardStyle(config: ModalConfig): ViewStyle {
	if (config.dialogSize === "calendar") return styles.calendarDialogCard;
	if (config.dialogSize === "compact") return styles.compactDialogCard;
	return styles.dialogCard;
}

/** Renders a stack entry below the top dialog — content only, no backdrop. */
function ModalUnderlay({ modal }: { modal: ModalInstance }) {
	const config = MODAL_CONFIG[modal.type];
	if (!config) return null;

	const Component = config.Component;

	if (modal.displayStyle === "dialog") {
		return (
			<View style={styles.dialogUnderlay} pointerEvents="none">
				<View
					className="bg-darkerBg rounded-2xl border-2 border-[rgba(255,255,255,0.25)] overflow-hidden"
					style={getDialogCardStyle(config)}
				>
					<Component {...modal.props} />
				</View>
			</View>
		);
	}

	return (
		<View
			style={styles.fullscreenUnderlay}
			className="bg-primaryBg"
			pointerEvents="none"
		>
			<BackButton onPress={() => {}} />
			<Component {...modal.props} />
		</View>
	);
}

// ── Openers ───────────────────────────────────────────────────────────────────

export function openItemCustomizationModal(item: MenuItem) {
	useModalStore.getState().openModal({
		type: "ITEM_CUSTOMIZATION_MODAL",
		props: { item },
	});
}

export function openEditItemModal(
	item: MenuItem,
	existingItem: OrderItem,
	editIndex: number,
) {
	useModalStore.getState().openModal({
		type: "ITEM_CUSTOMIZATION_MODAL",
		props: { item, edit: { item: existingItem, index: editIndex } },
	});
}

export function openReceiptPreviewModal() {
	useModalStore.getState().openModal({
		type: "RECEIPT_PREVIEW_MODAL",
		props: {},
	});
}

export function openCustomAmountModal(
	onConfirm: (amount: number) => void,
	placeholder?: string,
) {
	useModalStore.getState().openModal({
		type: "CUSTOM_AMOUNT_MODAL",
		props: { onConfirm, placeholder },
	});
}

export function openNewOrderModal(
	onConfirm: () => void,
	options?: {
		title?: string;
		flashIntervalMs?: number;
	},
) {
	useModalStore.getState().openModal({
		type: "NEW_ORDER_MODAL",
		props: { onConfirm, ...options },
	});
}


export function openConfirmationModal(props: ConfirmationModalProps) {
	useModalStore.getState().openModal({
		type: "CONFIRMATION_MODAL",
		props,
		displayStyle: "dialog",
	});
}

export function openPromoCatalogModal(props: PromoCatalogModalProps) {
	useModalStore.getState().openModal({
		type: "PROMO_CATALOG_MODAL",
		props,
		displayStyle: "dialog",
	});
}

export function openPromoChangeModal(promotion: Promotion) {
	const savingsCents = calculatePromoDiscount(
		promotion,
		CartStore.getState().workingOrder,
		new Date(),
	);
	const current = CartStore.getState().selectedPromotion;

	openConfirmationModal({
		header: "Better offer available",
		subtitle: promotion.name,
		description: current ? `Replaces: ${current.name}` : undefined,
		callout:
			savingsCents > 0 ? `Save $${(savingsCents / 100).toFixed(2)}` : undefined,
		buttonLayout: "column",
		confirm: {
			handle: () => {
				CartStore.getState().applyOrderPromotion(promotion);
			},
			text: "Apply promotion",
			dismissMode: "back",
		},
		reject: {
			handle: () => {
				if (promotion.id != null) {
					CartStore.getState().dismissPromo(promotion.id);
				}
			},
			text: "No thanks",
			dismissMode: "back",
		},
	});
}

export function openOrderFilterModal() {
	useModalStore.getState().openModal({
		type: "ORDER_FILTER",
		props: {},
		displayStyle: "dialog",
	});
}

export function openOrderInfoModal(order: Order) {
	useModalStore.getState().openModal({
		type: "ORDER_INFO",
		props: { order },
		displayStyle: "dialog",
	});
}

export function openFilterResetPromptModal(props: {
	onDismiss: () => void;
	onReset: () => void;
}) {
	useModalStore.getState().openModal({
		type: "FILTER_RESET_PROMPT",
		props,
		displayStyle: "dialog",
	});
}

export function openTableSelectorModal(onComplete: () => void) {
	useModalStore.getState().openModal({
		type: "TABLE_SELECTOR_MODAL",
		props: { onComplete },
	});
}

export function openDeliveryAddressModal(props: {
	initialAddress?: string;
	bias?: (Coordinates & { radiusMiles: number }) | null;
	onConfirm: (address: string, coords: Coordinates | null) => void;
}) {
	useModalStore.getState().openModal({
		type: "DELIVERY_ADDRESS_MODAL",
		props,
		displayStyle: "dialog",
	});
}

// ── Renderer ──────────────────────────────────────────────────────────────────

export function ModalMounter() {
	const stack = useModalStore((state) => state.stack);
	const close = useModalStore((state) => state.close);
	const goBack = useModalStore((state) => state.goBack);

	const isOpen = stack.length > 0;
	const currentModal = stack[stack.length - 1];
	const config = currentModal ? MODAL_CONFIG[currentModal.type] : null;
	const Component = config ? config.Component : null;

	if (!isOpen || !currentModal || !Component || !config) return null;

	if (currentModal.displayStyle === "dialog") {
		const cardStyle = getDialogCardStyle(config);
		const handleBackdropPress = () => {
			currentModal.props?.onReject?.();
			goBack();
		};
		const underlays = stack.slice(0, -1);
		return (
			<View style={styles.modalRoot}>
				{underlays.map((modal, index) => (
					<ModalUnderlay
						key={`underlay-${modal.type}-${index}`}
						modal={modal}
					/>
				))}
				<View style={styles.dialogOverlay}>
					<AnimatedDialogBackdrop
						key={`backdrop-${currentModal.type}-${stack.length}`}
						onPress={handleBackdropPress}
					/>
					<AnimatedDialogCard
						key={`${currentModal.type}-${stack.length}`}
						cardStyle={cardStyle}
						onPress={(e) => e.stopPropagation()}
					>
						<Component {...currentModal.props} />
					</AnimatedDialogCard>
				</View>
			</View>
		);
	}

	return (
		<View style={styles.modalRoot} className="bg-primaryBg">
			<BackButton onPress={close} />
			<Component {...currentModal.props} />
		</View>
	);
}

const styles = StyleSheet.create({
	modalRoot: {
		position: "absolute",
		top: 0,
		left: 0,
		right: 0,
		bottom: 0,
		zIndex: 9999,
		elevation: 999,
	},
	fullscreenUnderlay: {
		...StyleSheet.absoluteFillObject,
	},
	dialogUnderlay: {
		...StyleSheet.absoluteFillObject,
		justifyContent: "center",
		alignItems: "center",
	},
	dialogOverlay: {
		...StyleSheet.absoluteFillObject,
		justifyContent: "center",
		alignItems: "center",
	},
	dialogCard: {
		width: "80%",
		height: "80%",
	},
	compactDialogCard: {
		width: "80%",
		maxWidth: 480,
	},
	calendarDialogCard: {
		width: "50%",
	},
});
