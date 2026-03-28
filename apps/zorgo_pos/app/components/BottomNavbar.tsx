import "../../global.css";
import { Text, View, Pressable, ActivityIndicator } from "react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import { router, usePathname } from "expo-router";

import CalendarModal from "../components/CalendarModal";
import { SafeAreaView } from "react-native-safe-area-context";
import { format } from "date-fns";
import useOrderStore from "@zorgo/universal/store/OrderStore";
import {
    BrandingStore,
    calculateOrderTotal,
    CartStore,
    useLocationStore,
    getPromoDiscount,
} from "@zorgo/universal";
import { Plus, Calendar, Home, User, Wrench } from "iconoir-react-native";

import { twMerge } from "tailwind-merge";
import useCashStore from "@zorgo/native/store/CashStore";
import { OpenDrawerModal } from "../(tabs)/settings/_components/cash/OpenDrawerModal";
import { usePosOrderActions } from "../hooks/usePosOrderActions";
import { useOrdersView } from "../hooks/useOrdersView";
import { openPhoneInputModal } from "./ModalMounter";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";
import PrinterStore from "@zorgo/native/store/PrinterStore";

const TabSelect = ({
    selected,
    values,
    funcs,
}: {
    selected: number;
    values: string[];
    funcs: Array<() => void>;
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

const MenuPageButtons = () => {
    const [showOpenDrawerModal, setShowOpenDrawerModal] = useState(false);
    const [isOpeningDrawer, setIsOpeningDrawer] = useState(false);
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
        let cancelled = false;
        getPromoDiscount(subtotal, cart).then((r) => {
            if (!cancelled) {
                setContinuePreTaxCents(Math.max(0, subtotal - r.discount));
            }
        });
        return () => {
            cancelled = true;
        };
    }, [cartPromoKey, subtotal]);
    const activeSessionId = useCashStore((state) => state.activeSessionId);
    const defaultStartingCash = useCashStore(
        (state) => state.defaultStartingCash,
    );
    const openSession = useCashStore((state) => state.openSession);
    const locationId = useLocationStore(
        (state) => state.selectedLocation?.location_id,
    );

    const disabled = cart.items.length === 0 || isCreateOrder;

    const openDrawer = PrinterStore.getState().openRegister;

    const handleContinue = useCallback(() => {
        if (!hasCustomer) {
            openPhoneInputModal((c) => {
                CartStore.getState().setCustomer(c);
                if (!activeSessionId) {
                    setShowOpenDrawerModal(true);
                    return;
                }
                void handleAddOrderAndPay();
            });
            return;
        }
        if (!activeSessionId) {
            setShowOpenDrawerModal(true);
            return;
        }
        void handleAddOrderAndPay();
    }, [hasCustomer, activeSessionId, handleAddOrderAndPay]);

    const handleOpenDrawerAndContinue = useCallback(
        async (startingCash: number) => {
            if (!locationId) return;
            setIsOpeningDrawer(true);
            try {
                await openSession(locationId, startingCash);
                if (useCashStore.getState().activeSessionId) {
                    setShowOpenDrawerModal(false);
                    void handleAddOrderAndPay();
                }
            } finally {
                setIsOpeningDrawer(false);
            }
        },
        [locationId, openSession, handleAddOrderAndPay],
    );

    return (
        <View className="flex-row items-center gap-4 flex-1 justify-end">

            <AnimatedButton
                className={twMerge(
                    "flex-row border-2 border-faintWhite justify-center items-center p-3 px-5 rounded-xl",
                    disabled && "opacity-20",
                )}
                onPress={() => { openDrawer() }}
            >

                <Text
                    className="text-xl font-semibold"
                    style={{ color: primaryText }}
                >
                    Open Drawer
                </Text>

            </AnimatedButton>


            <TabSelect
                selected={3 - orderTypeId}
                values={["To Go", "Dine In"]}
                funcs={[2, 1].map(
                    (id) => () => CartStore.getState().setOrderType(id),
                )}
            />
            <Pressable
                className={twMerge(
                    "flex-row border-2 border-faintWhite justify-center items-center p-3 px-5 rounded-xl",
                    disabled && "opacity-20",
                )}
                onPress={handleContinue}
                disabled={disabled}
                style={{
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
            </Pressable>



        </View>
    );
};

// calendar should be here.. i couldnt get it to work
const OrderPageButtons = ({
    primaryColor,
    primaryText,
}: {
    primaryColor?: string;
    primaryText?: string;
}) => {
    const [showCalendarModal, setShowCalendarModal] = useState(false);
    const handlePressCalendar = useCallback(() => {
        showCalendarModal ? setShowCalendarModal(false) : setShowCalendarModal(true);
    }, []);

    const endDate = useOrderStore((state) => state.endDate);
    // Show active/past toggle only when viewing today's orders (end date is in the
    // future, meaning the default range is active rather than a historical selection).
    const isViewingToday = !endDate || endDate >= new Date();

    const { view, setView } = useOrdersView();

    return (
        <>
            {showCalendarModal && (
                <CalendarModal
                    visible={showCalendarModal}
                    onClose={() => setShowCalendarModal(false)}
                />
            )}

            <View className="flex-1 flex-row items-center justify-end gap-4 min-w-0">
                <View className="flex-row items-center gap-4 flex-shrink min-w-0 justify-end">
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

                    <AnimatedButton
                        className="flex-row items-center justify-center"
                        onPress={handlePressCalendar}
                    >
                        <Calendar color="white" strokeWidth={2} width={24} height={24} />
                    </AnimatedButton>
                </View>
            </View>
        </>
    );
};

// default buttons regardless of state
export default function BottomNavbar() {
    const primaryColor = BrandingStore((state) => state.branding?.primary_color);
    const primaryText = BrandingStore((state) => state.branding?.primary_text);

    const activePage = usePathname();

    const handlePageChange = useCallback((page: string) => {
        router.navigate(page as any);
    }, []);

    const onMenu = activePage === "/menu";
    const onHome = activePage === "/";

    return (
        <SafeAreaView edges={["bottom"]} className="bg-darkerBg">
            <View className="p-4 flex-row items-center gap-4 bg-darkerBg border-t border-faintWhite">
                <View className="flex-row items-center gap-8 ml-4 shrink-0">
                    <Pressable
                        className="flex-row items-center gap-2"
                        onPress={() => handlePageChange("/settings")}
                    >
                        <Wrench color="white" strokeWidth={2} width={24} height={24} />
                        <Text
                            className={twMerge(
                                "text-[rgba(255,255,255,0.5)] text-2xl",
                                activePage === "/settings" && "text-white",
                            )}
                        >
                            Settings
                        </Text>
                    </Pressable>

                    <Pressable
                        className="flex-row items-center gap-2"
                        onPress={() => handlePageChange("/")}
                    >
                        <Home color="white" strokeWidth={2} width={24} height={24} />
                        <Text
                            className={twMerge(
                                "text-[rgba(255,255,255,0.5)] text-2xl",
                                onHome && "text-white",
                            )}
                        >
                            Home
                        </Text>
                    </Pressable>
                </View>

                <View className="flex-1 flex-row items-center justify-end gap-4 min-w-0">
                    {onMenu && <MenuPageButtons />}
                    {onHome && (
                        <>
                            <OrderPageButtons
                                primaryColor={primaryColor}
                                primaryText={primaryText}
                            />
                            <AnimatedButton
                                className={twMerge(
                                    "w-[150px] gap-2 bg-primary flex h-14 rounded-xl items-center justify-center flex-row border-2 border-faintWhite shrink-0",
                                )}
                                onPress={() => {
                                    CartStore.getState().resetOrder();
                                    handlePageChange("/menu");
                                }}
                                text="New Order"
                            >
                                <Plus
                                    color="white"
                                    strokeWidth={3}
                                    width={24}
                                    height={24}
                                />
                                <Text
                                    className="font-bold text-center text-xl"
                                    style={{
                                        color: onMenu
                                            ? (primaryColor ?? "#000")
                                            : (primaryText ?? "#fff"),
                                    }}
                                >
                                    New Order
                                </Text>
                            </AnimatedButton>
                        </>
                    )}
                </View>
            </View>
        </SafeAreaView>
    );
}
