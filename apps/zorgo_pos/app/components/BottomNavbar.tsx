import "../../global.css";
import type { ReactNode } from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
    Text,
    View,
    Pressable,
    ActivityIndicator,
    Alert,
    Modal,
    ScrollView,
    type TextStyle,
    type ViewStyle,
} from "react-native";
import { router, usePathname } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { isSameDay, isToday } from "date-fns";
import { twMerge } from "tailwind-merge";
import { Plus, Calendar, Home, Wrench } from "iconoir-react-native";

import AgentAlerts from "./AgentAlerts";
import CalendarModal from "./CalendarModal";
import useOrderStore from "@zorgo/universal/store/OrderStore";
import {
    BrandingStore,
    calculateOrderTotal,
    CartStore,
    useLocationStore,
} from "@zorgo/universal";
import useCashStore from "@zorgo/native/store/CashStore";
import { usePosOrderActions } from "../hooks/usePosOrderActions";
import { useOrdersView } from "../hooks/useOrdersView";
import { openPhoneInputModal } from "./ModalMounter";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";
import { SessionStore } from "@zorgo/native/store";
import PrinterStore from "@zorgo/native/store/PrinterStore";
import type { Employee } from "@zorgo/universal/interfaces";
import { OpenDrawerModal } from "../(tabs)/settings/_components/cash/OpenDrawerModal";
import ConfirmActionModal from "./modals/ConfirmActionModal";
import ServerSelectionModal from "./modals/ServerSelectionModal";

// --- layout / style tokens (Tailwind class strings) ---

const MENU_ORDER_PILL_CLASS =
    "flex-row border-2 border-faintWhite justify-center items-center p-3 px-5 rounded-xl";

const TOOLBAR_PRIMARY_BTN_BASE =
    "gap-2 bg-primary flex-row h-14 rounded-xl items-center justify-center border-2 border-faintWhite shrink-0 px-4";

const BOTTOM_NAV_HEIGHT = 112;

const NAV_ICON = {
    color: "white" as const,
    strokeWidth: 2 as const,
    width: 24,
    height: 24,
};

// --- shared building blocks ---

type BottomNavButtonProps = {
    className?: string;
    outerStyle?: ViewStyle;
    onPress?: () => void;
    disabled?: boolean;
    /**
     * Default `animated` wraps content in `AnimatedButton`.
     * `pressable` uses RN `Pressable` when you need classic press semantics (e.g. nested gestures).
     */
    variant?: "animated" | "pressable";
    /** Shown left of `label` (e.g. calendar or plus icon). */
    leading?: ReactNode;
    /** Primary line of text. */
    label?: string;
    /** Second segment on the same row (e.g. formatted price). */
    secondaryLabel?: string;
    labelClassName?: string;
    secondaryLabelClassName?: string;
    labelStyle?: TextStyle;
    secondaryLabelStyle?: TextStyle;
    numberOfLines?: number;
    loading?: boolean;
    activityIndicatorColor?: string;
};

function BottomNavButton({
    className,
    outerStyle,
    onPress,
    disabled,
    variant = "animated",
    leading,
    label,
    secondaryLabel,
    labelClassName,
    secondaryLabelClassName,
    labelStyle,
    secondaryLabelStyle,
    numberOfLines,
    loading,
    activityIndicatorColor = "white",
}: BottomNavButtonProps) {
    const mergedClassName = twMerge(className);

    const rowContent =
        loading ? (
            <ActivityIndicator color={activityIndicatorColor} />
        ) : (
            <View className="flex-row items-center justify-center gap-2 min-w-0 max-w-full">
                {leading}
                {label != null && label !== "" ? (
                    <Text
                        className={twMerge(
                            "text-xl font-semibold text-white min-w-0",
                            labelClassName,
                        )}
                        style={labelStyle}
                        numberOfLines={numberOfLines}
                    >
                        {label}
                    </Text>
                ) : null}
                {secondaryLabel != null && secondaryLabel !== "" ? (
                    <Text
                        className={twMerge(
                            "text-xl font-semibold text-white shrink-0",
                            secondaryLabelClassName,
                        )}
                        style={secondaryLabelStyle}
                    >
                        {secondaryLabel}
                    </Text>
                ) : null}
            </View>
        );

    const touchStyle: ViewStyle = {
        alignSelf: "flex-start",
        maxWidth: "100%",
        ...outerStyle,
    };

    if (variant === "pressable") {
        return (
            <Pressable
                className={mergedClassName}
                onPress={onPress}
                disabled={disabled}
                style={touchStyle}
            >
                {rowContent}
            </Pressable>
        );
    }

    const node = (
        <AnimatedButton
            className={mergedClassName}
            style={touchStyle}
            onPress={disabled ? undefined : onPress}
        >
            {rowContent}
        </AnimatedButton>
    );
    if (disabled) {
        return <View pointerEvents="none">{node}</View>;
    }
    return node;
}

const TabSelect = ({
    selected,
    values,
    funcs,
}: {
    selected: number;
    values: string[];
    funcs: (() => void)[];
}) => {
    return (
        <View
            className="flex-row items-center justify-center bg-darkerBg rounded-xl border-2 border-faintWhite overflow-hidden"
            style={{ elevation: 5 }}
        >
            {values.map((value, index) => (
                <AnimatedButton
                    key={value}
                    onPress={() => funcs[index]?.()}
                    toggled={selected === index + 1}
                    className={twMerge(
                        "px-5 py-3 rounded-lg items-center justify-center",
                        selected === index + 1 && "bg-lighterBg",
                    )}
                >
                    <Text
                        className={twMerge(
                            "text-white text-xl font-semibold opacity-50",
                            selected === index + 1 && "opacity-100",
                        )}
                    >
                        {value}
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
            onPress={() => onNavigate(href)}
        >
            {icon}
            <Text
                className={twMerge(
                    "text-[rgba(255,255,255,0.5)] text-2xl",
                    active && "text-white",
                )}
            >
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
    const employees = SessionStore((state) => state.employees);
    const [waiterPickerOpen, setWaiterPickerOpen] = useState(false);
    const serverId = CartStore((state) => state.workingOrder.server_id);
    const setServerId = CartStore((state) => state.setServerId);

    const selectedWaiter = useMemo(() => {
        if (serverId == null || !Number.isInteger(Number(serverId)) || Number(serverId) <= 0) {
            return null;
        }
        return (
            employees.find((e) => Number(e.employee_id) === Number(serverId)) ??
            null
        );
    }, [employees, serverId]);

    const [isOpeningDrawer, setIsOpeningDrawer] = useState(false);
    const [waitingForDrawerSession, setWaitingForDrawerSession] =
        useState(false);
    const [saveConfirmOpen, setSaveConfirmOpen] = useState(false);
    const [saveConfirmMessage, setSaveConfirmMessage] = useState("");
    const [confirmedPaymentAction, setConfirmedPaymentAction] = useState<
        import("@zorgo/universal").OrderModifyPaymentAction
    >("none");
    const {
        handleAddOrderAndPay,
        isCreateOrder,
        previewModifiedOrder,
        saveModifiedOrder,
        isSavingModification,
    } = usePosOrderActions();
    const primaryColor = BrandingStore(
        (state) => state.branding?.primary_color,
    );
    const primaryText = BrandingStore((state) => state.branding?.primary_text);
    const cartItems = CartStore((state) => state.workingOrder.items);
    const customer = CartStore((state) => state.workingOrder.customer);
    const cartLocationId = CartStore((state) => state.workingOrder.location_id);
    const promoCode = CartStore((state) => state.workingOrder.promo_code);
    const editSession = CartStore((state) => state.editSession);
    const hasMeaningfulEditChanges = CartStore((state) =>
        state.hasMeaningfulEditChanges(),
    );
    const hasCustomer = !!(customer?.first_name || customer?.customer_id);
    const orderTypeId = CartStore((state) => state.workingOrder.type_id ?? 1);
    const subtotal = useMemo(
        () =>
            calculateOrderTotal({
                items: cartItems,
                location_id: cartLocationId,
                promo_code: promoCode,
            } as any),
        [cartItems, cartLocationId, promoCode],
    );
    const cartPromoKey = useMemo(
        () =>
            JSON.stringify({
                loc: cartLocationId,
                code: promoCode ?? null,
                items: cartItems.map((i) => ({
                    id: i.item_id,
                    q: i.quantity,
                    p: i.price,
                })),
            }),
        [cartItems, cartLocationId, promoCode],
    );

    const [continuePreTaxCents, setContinuePreTaxCents] = useState(subtotal);

    useEffect(() => {
        if (cartItems.length === 0 || !cartLocationId) {
            setContinuePreTaxCents(0);
            return;
        }
        setContinuePreTaxCents(subtotal);
    }, [cartItems.length, cartLocationId, cartPromoKey, subtotal]);

    useEffect(() => {
        if (CartStore.getState().workingOrder.type_id == null) {
            CartStore.getState().setOrderType(1);
        }
    }, []);

    const activeSessionId = useCashStore((state) => state.activeSessionId);
    const openSession = useCashStore((state) => state.openSession);
    const defaultStartingCash = useCashStore((state) => state.defaultStartingCash);
    const selectedLocationId = useLocationStore(
        (state) => state.selectedLocation?.location_id,
    );

    const checkoutDisabled = editSession
        ? cartItems.length === 0 || isSavingModification || !hasMeaningfulEditChanges
        : cartItems.length === 0 || isCreateOrder;

    const openDrawer = PrinterStore.getState().openRegister;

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
        if (editSession) {
            const run = async () => {
                try {
                    const preview = await previewModifiedOrder();
                    if (preview.requiresConfirmation) {
                        setConfirmedPaymentAction(preview.paymentImpact.action);
                        setSaveConfirmMessage(preview.paymentImpact.message);
                        setSaveConfirmOpen(true);
                        return;
                    }

                    const result = await saveModifiedOrder(
                        preview.paymentImpact.action,
                    );
                    CartStore.getState().finishEditSession();

                    if (result.paymentAction === "collect_additional_payment") {
                        router.navigate(`/payment?orderId=${result.order.order_id}` as any);
                        return;
                    }

                    if (result.paymentAction === "cash_payout_required") {
                        Alert.alert(
                            "Cash payout required",
                            result.paymentImpact.message,
                        );
                    } else if (result.paymentAction === "refund_processed") {
                        Alert.alert("Refund processed", result.paymentImpact.message);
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

        if (!activeSessionId) {
            setWaitingForDrawerSession(true);
            return;
        }
        if (!hasCustomer) {
            openPhoneInputModal((c) => {
                CartStore.getState().setCustomer(c);
                void handleAddOrderAndPay();
            });
            return;
        }
        void handleAddOrderAndPay();
    }, [
        editSession,
        hasCustomer,
        activeSessionId,
        handleAddOrderAndPay,
        previewModifiedOrder,
        saveModifiedOrder,
    ]);

    const handleConfirmSave = useCallback(() => {
        const run = async () => {
            try {
                setSaveConfirmOpen(false);
                const result = await saveModifiedOrder(confirmedPaymentAction);
                CartStore.getState().finishEditSession();

                if (result.paymentAction === "collect_additional_payment") {
                    router.navigate(`/payment?orderId=${result.order.order_id}` as any);
                    return;
                }

                if (result.paymentAction === "cash_payout_required") {
                    Alert.alert("Cash payout required", result.paymentImpact.message);
                } else if (result.paymentAction === "refund_processed") {
                    Alert.alert("Refund processed", result.paymentImpact.message);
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
    }, [confirmedPaymentAction, saveModifiedOrder]);



    return (
        <>
            <ConfirmActionModal
                open={saveConfirmOpen}
                setOpen={setSaveConfirmOpen}
                title={saveConfirmMessage || "Confirm order update?"}
                onConfirm={handleConfirmSave}
            />
            <OpenDrawerModal
                visible={waitingForDrawerSession && !activeSessionId}
                defaultAmount={defaultStartingCash}
                onConfirm={handleOpenDrawerSession}
                onClose={() => setWaitingForDrawerSession(false)}
                loading={isOpeningDrawer}
                requireAction
            />

            <ServerSelectionModal
                visible={waiterPickerOpen}
                employees={employees}
                setVisible={setWaiterPickerOpen}
                setServerId={setServerId}
                getEmployeeDisplayLabel={getEmployeeDisplayLabel}
            />





            <View className="flex-row items-center gap-4 flex-1 justify-end">
                <BottomNavButton
                    className={twMerge(
                        MENU_ORDER_PILL_CLASS,
                        isOpeningDrawer && "opacity-50",
                    )}
                    onPress={() => setWaiterPickerOpen(true)}
                    variant="pressable"
                    label={
                        selectedWaiter
                            ? getEmployeeDisplayLabel(selectedWaiter)
                            : "Choose Server"
                    }
                    labelClassName={
                        selectedWaiter ? "text-white" : "text-white/60"
                    }
                    numberOfLines={1}
                />

                <BottomNavButton
                    className={twMerge(
                        MENU_ORDER_PILL_CLASS,
                        isOpeningDrawer && "opacity-50",
                    )}
                    onPress={openDrawer}
                    label="Register"
                />

                <TabSelect
                    selected={orderTypeId === 2 ? 1 : 2}
                    values={["To Go", "Dine In"]}
                    funcs={[2, 1].map(
                        (id) => () => CartStore.getState().setOrderType(id),
                    )}
                />
                <BottomNavButton
                    className={twMerge(
                        MENU_ORDER_PILL_CLASS,
                        checkoutDisabled && "opacity-20",
                    )}
                    onPress={handleContinue}
                    disabled={checkoutDisabled}
                    outerStyle={{
                        elevation: 5,
                        backgroundColor: primaryColor ?? "#6366f1",
                    }}
                    loading={isCreateOrder || isSavingModification}
                    activityIndicatorColor={primaryText ?? "#ffffff"}
                    label={
                        isCreateOrder || isSavingModification
                            ? undefined
                            : editSession
                              ? "Save Changes"
                              : "Continue"
                    }
                    secondaryLabel={
                        isCreateOrder || isSavingModification
                            ? undefined
                            : `$${(continuePreTaxCents / 100).toFixed(2)}`
                    }
                    labelStyle={
                        isCreateOrder || isSavingModification
                            ? undefined
                            : { color: primaryText }
                    }
                    secondaryLabelStyle={
                        isCreateOrder || isSavingModification
                            ? undefined
                            : { color: primaryText }
                    }
                />
            </View>
        </>
    );
};

// calendar should be here.. i couldnt get it to work
const OrderPageButtons = () => {
    const [showCalendarModal, setShowCalendarModal] = useState(false);
    const handlePressCalendar = useCallback(() => {
        setShowCalendarModal((open) => !open);
    }, []);

    const startDate = useOrderStore((state) => state.startDate);
    const endDate = useOrderStore((state) => state.endDate);
    const isViewingToday =
        startDate == null ||
        (startDate != null &&
            endDate != null &&
            isSameDay(startDate, endDate) &&
            isToday(startDate));

    const { view, setView } = useOrdersView();

    return (
        <>
            <CalendarModal
                visible={showCalendarModal}
                onClose={() => setShowCalendarModal(false)}
            />

            <View className="flex-1 flex-row items-center justify-end gap-4 min-w-0 flex-shrink">
                <BottomNavButton
                    className={TOOLBAR_PRIMARY_BTN_BASE}
                    onPress={handlePressCalendar}
                    leading={<Calendar {...NAV_ICON} />}
                />

                {isViewingToday && (
                    <TabSelect
                        selected={view === "active" ? 1 : 2}
                        values={["Active", "Past"]}
                        funcs={[
                            () => setView("active"),
                            () => setView("past"),
                        ]}
                    />
                )}
            </View>
        </>
    );
};

// default buttons regardless of state
export default function BottomNavbar() {
    const [discardEditOpen, setDiscardEditOpen] = useState(false);
    const [pendingPage, setPendingPage] = useState<string | null>(null);
    const activePage = usePathname();
    const editSession = CartStore((state) => state.editSession);
    const hasMeaningfulEditChanges = CartStore((state) =>
        state.hasMeaningfulEditChanges(),
    );

    const handlePageChange = useCallback((page: string) => {
        if (
            activePage === "/menu" &&
            editSession &&
            hasMeaningfulEditChanges &&
            page !== "/menu"
        ) {
            setPendingPage(page);
            setDiscardEditOpen(true);
            return;
        }
        if (activePage === "/menu" && editSession && page !== "/menu") {
            CartStore.getState().cancelEditSession(true);
        }
        router.navigate(page as any);
    }, [activePage, editSession, hasMeaningfulEditChanges]);

    const handleDiscardEditAndNavigate = useCallback(() => {
        CartStore.getState().cancelEditSession(true);
        setDiscardEditOpen(false);
        if (pendingPage) {
            router.navigate(pendingPage as any);
            setPendingPage(null);
        }
    }, [pendingPage]);

    const onMenu = activePage === "/menu";
    const onHome = activePage === "/";

    return (
        <SafeAreaView edges={["bottom"]} className="bg-darkerBg">
            <ConfirmActionModal
                open={discardEditOpen}
                setOpen={setDiscardEditOpen}
                title="Discard changes to this modified order?"
                onConfirm={handleDiscardEditAndNavigate}
            />
            <View
                className="px-4 flex-row items-center gap-4 bg-darkerBg border-t border-faintWhite"
                style={{ height: BOTTOM_NAV_HEIGHT }}
            >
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
                </View>

                <View className="flex-1 flex-row items-center justify-end gap-4 min-w-0">
                    {onMenu && <MenuPageButtons />}
                    {onHome && (
                        <>
                            <OrderPageButtons />
                            <BottomNavButton
                                className={TOOLBAR_PRIMARY_BTN_BASE}
                                onPress={() => {
                                    CartStore.getState().resetOrder();
                                    handlePageChange("/menu");
                                }}
                                leading={<Plus {...NAV_ICON} strokeWidth={3} />}
                                label="New Order"
                                labelClassName="font-bold text-white"
                            />
                        </>
                    )}
                </View>
            </View>
        </SafeAreaView>
    );
}
