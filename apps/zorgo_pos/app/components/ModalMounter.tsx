import { View, Pressable, StyleSheet } from "react-native";
import { useModalStore } from "@zorgo/universal/store/ModalStore";
import ItemCustomizationModal from "./modals/ItemCustomizationModal";
import ConfirmationModal, {
	ConfirmationModalProps,
} from "./modals/ConfirmationModal";
import PromoCatalogModal, {
	PromoCatalogModalProps,
} from "./modals/PromoCatalogModal";
import { MenuItem, OrderItem, Customer, Promotion } from "@zorgo/universal/interfaces";
import Receipt from "@zorgo/native/components/Receipt";
import CustomAmountInputModal from "./modals/CustomAmountInputModal";
import PhoneInputModal from "./modals/PhoneInputModal";
import NameInputModal from "./modals/NameInputModal";
import NewOrderModal from "./modals/NewOrderModal";
import {
	CartStore,
	ReceiptStore,
	calculatePromoDiscount,
} from "@zorgo/universal";
import BackButton from "./BackButton";
import { OrderInfoContent, RefundContent } from "./modals/OrderInfoModal";
import OrderFilterModal from "./modals/OrderFilterModal";
import OrderFilterCalendarContent from "./modals/OrderFilterCalendarContent";
import { Order } from "@zorgo";

interface ModalConfig {
	title?: string;
	Component: React.ComponentType<any>;
	/** Controls dialog card sizing. "compact" auto-sizes to content (max 480px). "calendar" uses 50% width. Default fills 80%×80%. */
	dialogSize?: "compact" | "calendar";
	/** When true the backdrop tap calls goBack() instead of close(), preserving the modal below. */
	backdropGoBack?: true;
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
	PHONE_INPUT_MODAL: {
		title: "Customer Phone",
		Component: PhoneInputModal,
	},
	NAME_INPUT_MODAL: {
		title: "Customer Name",
		Component: NameInputModal,
	},
	ORDER_INFO: {
		Component: OrderInfoContent,
	},
	ORDER_REFUND: {
		Component: RefundContent,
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
		backdropGoBack: true,
	},
	PROMO_CATALOG_MODAL: {
		title: "Select Promotion",
		Component: PromoCatalogModal,
	},
};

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

export function openPhoneInputModal(
	onComplete: (customer: Customer) => void,
	onClose?: () => void,
) {
	useModalStore.getState().openModal({
		type: "PHONE_INPUT_MODAL",
		props: { onComplete, onClose },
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

export function openNameInputModal(
	phone: string,
	onComplete: (customer: Customer) => void,
) {
	useModalStore.getState().openModal({
		type: "NAME_INPUT_MODAL",
		props: { phone, onComplete },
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
		badge:
			savingsCents > 0 ? `Save $${(savingsCents / 100).toFixed(2)}` : undefined,
		buttonLayout: "column",
		confirm: {
			handle: () => {
				CartStore.getState().applyOrderPromotion(promotion);
			},
			text: "Apply promotion",
			closeAllOnPress: false,
		},
		reject: {
			handle: () => {
				if (promotion.id != null) {
					CartStore.getState().dismissPromo(promotion.id);
				}
			},
			text: "No thanks",
			closeAllOnPress: false,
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
		const cardStyle =
			config.dialogSize === "calendar"
				? styles.calendarDialogCard
				: config.dialogSize === "compact"
					? styles.compactDialogCard
					: styles.dialogCard;
		const handleBackdropPress = () => {
			currentModal.props?.onReject?.();
			if (config.backdropGoBack) goBack();
			else close();
		};
		return (
			<View style={styles.dialogOverlay}>
				<Pressable
					style={StyleSheet.absoluteFill}
					onPress={handleBackdropPress}
				/>
				<Pressable
					className="bg-darkerBg rounded-2xl border-2 border-[rgba(255,255,255,0.25)] overflow-hidden"
					style={cardStyle}
					onPress={(e) => e.stopPropagation()}>
					<Component {...currentModal.props} />
				</Pressable>
			</View>
		);
	}

	return (
		<View style={styles.fullscreen} className="bg-primaryBg">
			<BackButton onPress={close} />
			<Component {...currentModal.props} />
		</View>
	);
}

const styles = StyleSheet.create({
	fullscreen: {
		position: "absolute",
		top: 0,
		left: 0,
		right: 0,
		bottom: 0,
		zIndex: 9999,
		elevation: 999,
	},
	dialogOverlay: {
		position: "absolute",
		top: 0,
		left: 0,
		right: 0,
		bottom: 0,
		zIndex: 9999,
		elevation: 999,
		justifyContent: "center",
		alignItems: "center",
		backgroundColor: "rgba(0,0,0,0.6)",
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
