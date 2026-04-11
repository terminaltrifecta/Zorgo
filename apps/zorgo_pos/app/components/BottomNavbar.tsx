import "../../global.css";
import type { ReactNode } from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
    Text,
    View,
    Pressable,
    ActivityIndicator,
    type ViewStyle,
} from "react-native";
import { router, usePathname } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { isSameDay, isToday } from "date-fns";
import { twMerge } from "tailwind-merge";
import { Plus, Calendar, Home, Wrench, Box3dCenter } from "iconoir-react-native";

import AgentAlerts from "./AgentAlerts";
import CalendarModal from "./CalendarModal";
import useOrderStore from "@zorgo/universal/store/OrderStore";
import {
    BrandingStore,
    calculateOrderTotal,
    CartStore,
    useLocationStore,
    getPromoDiscount,
} from "@zorgo/universal";
import useCashStore from "@zorgo/native/store/CashStore";
import { usePosOrderActions } from "../hooks/usePosOrderActions";
import { useOrdersView } from "../hooks/useOrdersView";
import { openPhoneInputModal } from "./ModalMounter";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";
import PrinterStore from "@zorgo/native/store/PrinterStore";
import { OpenDrawerModal } from "../(tabs)/settings/_components/cash/OpenDrawerModal";

// --- layout / style tokens (Tailwind class strings) ---

const MENU_ORDER_PILL_CLASS =
    "flex-row border-2 border-faintWhite justify-center items-center p-3 px-5 rounded-xl";

const TOOLBAR_PRIMARY_BTN_BASE =
    "gap-2 bg-primary flex h-14 rounded-xl items-center justify-center flex-row border-2 border-faintWhite shrink-0";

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
                style={outerStyle}
            >
                {children}
            </Pressable>
        );
    }

    const node = (
        <AnimatedButton
            className={className}
            style={outerStyle}
            onPress={disabled ? undefined : onPress}
        >
            {children}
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
                <Pressable
                    key={value}
                    onPress={() => funcs[index]?.()}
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
                </Pressable>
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

const MenuPageButtons = () => {
    const [isOpeningDrawer, setIsOpeningDrawer] = useState(false);
    const [waitingForDrawerSession, setWaitingForDrawerSession] =
        useState(false);
    const { handleAddOrderAndPay, isCreateOrder } = usePosOrderActions();
    const primaryColor = BrandingStore(
        (state) => state.branding?.primary_color,
    );
    const primaryText = BrandingStore((state) => state.branding?.primary_text);
    const cart = CartStore((state) => state.workingOrder);
    const customer = CartStore((state) => state.workingOrder.customer);
    const hasCustomer = !!(customer?.first_name || customer?.customer_id);
    const orderTypeId = CartStore((state) => state.workingOrder.type_id);
    const subtotal = calculateOrderTotal(cart);
    const cartPromoKey = useMemo(
        () =>
            JSON.stringify({
                loc: cart.location_id,
                code: cart.promo_code ?? null,
                items: cart.items.map((i) => ({
                    id: i.item_id,
                    q: i.quantity,
                    p: i.price,
                })),
            }),
        [cart.items, cart.location_id, cart.promo_code],
    );

    const [continuePreTaxCents, setContinuePreTaxCents] = useState(subtotal);

    useEffect(() => {
        if (cart.items.length === 0 || !cart.location_id) {
            setContinuePreTaxCents(0);
            return;
        }
        setContinuePreTaxCents(subtotal);
    }, [cartPromoKey, subtotal]);

    const activeSessionId = useCashStore((state) => state.activeSessionId);
    const openSession = useCashStore((state) => state.openSession);
    const defaultStartingCash = useCashStore((state) => state.defaultStartingCash);
    const locationId = useLocationStore(
        (state) => state.selectedLocation?.location_id,
    );

    const disabled = cart.items.length === 0 || isCreateOrder;

    const openDrawer = PrinterStore.getState().openRegister;

    const handleOpenDrawerSession = useCallback(
        async (startingCash: number) => {
            if (!locationId) {
                return;
            }

            setIsOpeningDrawer(true);
            try {
                await openSession(locationId, startingCash);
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
        [waitingForDrawerSession, handleAddOrderAndPay, locationId, openSession],
    );

    const handleContinue = useCallback(() => {
        if (!hasCustomer) {
            openPhoneInputModal((c) => {
                CartStore.getState().setCustomer(c);
                if (!activeSessionId) {
                    setWaitingForDrawerSession(true);
                    return;
                }
                void handleAddOrderAndPay();
            });
            return;
        }
        if (!activeSessionId) {
            setWaitingForDrawerSession(true);
            return;
        }
        void handleAddOrderAndPay();
    }, [hasCustomer, activeSessionId, handleAddOrderAndPay]);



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
                        MENU_ORDER_PILL_CLASS,
                        disabled && "opacity-20",
                    )}
                    onPress={openDrawer}
                >
                    <Text
                        className="text-xl font-semibold text-white"
                    >
                        Open Drawer
                    </Text>
                </BottomNavButton>

                <TabSelect
                    selected={3 - orderTypeId}
                    values={["To Go", "Dine In"]}
                    funcs={[2, 1].map(
                        (id) => () => CartStore.getState().setOrderType(id),
                    )}
                />
                <BottomNavButton
                    variant="pressable"
                    className={twMerge(
                        MENU_ORDER_PILL_CLASS,
                        disabled && "opacity-20",
                    )}
                    onPress={handleContinue}
                    disabled={disabled}
                    outerStyle={{
                        elevation: 5,
                        backgroundColor: primaryColor ?? "#6366f1",
                    }}
                >
                    {isCreateOrder ? (
                        <ActivityIndicator color={primaryText} />
                    ) : (
                        <>
                            <Text
                                className="text-xl font-semibold"
                                style={{ color: primaryText }}
                            >
                                Continue
                            </Text>
                            <Text
                                className="text-xl font-semibold ml-2.5"
                                style={{ color: primaryText }}
                            >
                                ${(continuePreTaxCents / 100).toFixed(2)}
                            </Text>
                        </>
                    )}
                </BottomNavButton>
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
                    className={twMerge(TOOLBAR_PRIMARY_BTN_BASE, "w-[50px]")}
                    onPress={handlePressCalendar}
                >
                    <Calendar {...NAV_ICON} />
                </BottomNavButton>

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
    const primaryText = BrandingStore((state) => state.branding?.primary_text);

    const activePage = usePathname();

    const handlePageChange = useCallback((page: string) => {
        router.navigate(page as any);
    }, []);

    const onMenu = activePage === "/menu";
    const onHome = activePage === "/";
    const onInventory = activePage === "/inventory";

    return (
        <SafeAreaView edges={["bottom"]} className="bg-darkerBg">
            <View className="px-4 py-4 h-[15vh] flex-row items-center gap-4 bg-darkerBg border-t border-faintWhite">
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
                    <NavbarNavLink
                        href="/inventory"
                        label="Prep"
                        icon={<Box3dCenter {...NAV_ICON} />}
                        active={onInventory}
                        onNavigate={handlePageChange}
                    />
                </View>

                <View className="flex-1 flex-row items-center justify-end gap-4 min-w-0">
                    {onMenu && <MenuPageButtons />}
                    {onHome && (
                        <>
                            <OrderPageButtons />
                            <BottomNavButton
                                className={twMerge(
                                    TOOLBAR_PRIMARY_BTN_BASE,
                                    "w-[150px]",
                                )}
                                onPress={() => {
                                    CartStore.getState().resetOrder();
                                    handlePageChange("/menu");
                                }}
                            >
                                <Plus {...NAV_ICON} strokeWidth={3} />
                                <Text
                                    className="font-bold text-center text-xl text-white"

                                >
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
