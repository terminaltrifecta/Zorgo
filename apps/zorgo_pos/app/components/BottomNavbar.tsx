import "../../global.css";
import { Text, View, Pressable, ActivityIndicator } from "react-native";
import { useCallback, useState } from "react";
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
} from "@zorgo/universal";
import { Plus, Calendar, Home, User, Wrench } from "iconoir-react-native";

import { twMerge } from "tailwind-merge";
import useCashStore from "@zorgo/native/store/CashStore";
import { OpenDrawerModal } from "../(tabs)/settings/_components/cash/OpenDrawerModal";
import { usePosOrderActions } from "../hooks/usePosOrderActions";
import { openPhoneInputModal } from "./ModalMounter";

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
    const activeSessionId = useCashStore((state) => state.activeSessionId);
    const defaultStartingCash = useCashStore(
        (state) => state.defaultStartingCash,
    );
    const openSession = useCashStore((state) => state.openSession);
    const locationId = useLocationStore(
        (state) => state.selectedLocation?.location_id,
    );

    const disabled = cart.items.length === 0 || !hasCustomer || isCreateOrder;
    const handleContinue = useCallback(() => {
        if (!activeSessionId) {
            setShowOpenDrawerModal(true);
            return;
        }
        void handleAddOrderAndPay();
    }, [activeSessionId, handleAddOrderAndPay]);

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
            <Pressable
                className="p-3 px-5 bg-darkerBg flex-row items-center gap-2 justify-center border-2 border-faintWhite rounded-xl"
                style={{ elevation: 5 }}
                onPress={() =>
                    openPhoneInputModal((c) =>
                        CartStore.getState().setCustomer(c),
                    )
                }
            >
                <User
                    width={24}
                    height={24}
                    color="rgba(255,255,255,0.75)"
                    strokeWidth={2}
                />
                <Text className="text-xl  text-white opacity-75">
                    {hasCustomer ? customer.first_name : "Enter phone"}
                </Text>
            </Pressable>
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
                            ${(subtotal / 100).toFixed(2)}
                        </Text>
                    </>
                )}
            </Pressable>

            <OpenDrawerModal
                visible={showOpenDrawerModal}
                defaultAmount={defaultStartingCash}
                onConfirm={handleOpenDrawerAndContinue}
                onClose={() => setShowOpenDrawerModal(false)}
                loading={isOpeningDrawer}
                requireAction
            />
        </View>
    );
};

const OrderPageButtons = ({
    primaryColor,
    primaryText,
}: {
    primaryColor?: string;
    primaryText?: string;
}) => {
    const [calendarOpen, setCalendarOpen] = useState(false);
    const [loadingOrders, setLoadingOrders] = useState(false);
    const startDate = useOrderStore((state) => state.startDate);
    const ordersViewActive = useOrderStore((state) => state.ordersViewActive);
    const setOrdersViewActive = useOrderStore(
        (state) => state.setOrdersViewActive,
    );

    const handlePageChange = useCallback((page: string) => {
        router.navigate(page as any);
    }, []);

    const openCalendar = useCallback(() => {
        setCalendarOpen(true);
    }, []);

    const selectActiveOrders = useCallback(() => {
        setOrdersViewActive(true);
    }, [setOrdersViewActive]);

    const selectCompletedOrders = useCallback(() => {
        setOrdersViewActive(false);
    }, [setOrdersViewActive]);

    return (
        <View className="flex-1 flex-row items-center justify-end gap-4 min-w-0">
            <View className="flex-row items-center gap-4 flex-shrink min-w-0 justify-end">
                <TabSelect
                    selected={ordersViewActive ? 1 : 2}
                    values={["Active", "Completed"]}
                    funcs={[selectActiveOrders, selectCompletedOrders]}
                />
                <Pressable
                    className="flex-row items-center gap-2 bg-primaryBg h-14 rounded-xl border-2 border-faintWhite px-4"
                    onPress={openCalendar}
                    disabled={loadingOrders}
                >
                    <Calendar
                        color="white"
                        strokeWidth={2}
                        width={24}
                        height={24}
                    />
                    <Text className="text-xl font-semibold text-white">
                        {startDate
                            ? format(startDate, "MM/dd/yyyy")
                            : format(new Date(), "MM/dd/yyyy")}
                    </Text>
                </Pressable>
                <Pressable
                    className="w-[150px] gap-2 flex h-14 rounded-xl items-center justify-center flex-row border-2 border-faintWhite"
                    style={{
                        backgroundColor: primaryColor ?? "#6366f1",
                        elevation: 10,
                    }}
                    onPress={() => {
                        CartStore.getState().resetOrder();
                        handlePageChange("/menu");
                    }}
                >
                    <Plus
                        color={primaryText ?? "#fff"}
                        strokeWidth={3}
                        width={24}
                        height={24}
                    />
                    <Text
                        className="font-bold text-center text-xl"
                        style={{ color: primaryText }}
                    >
                        New Order
                    </Text>
                </Pressable>
            </View>
            <CalendarModal
                visible={calendarOpen}
                onClose={() => setCalendarOpen(false)}
                onLoadingChange={setLoadingOrders}
            />
        </View>
    );
};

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
                        <OrderPageButtons
                            primaryColor={primaryColor}
                            primaryText={primaryText}
                        />
                    )}
                    {!onHome && (
                        <Pressable
                            className={twMerge(
                                "w-[150px] gap-2 flex h-14 rounded-xl items-center justify-center flex-row border-2 border-faintWhite shrink-0",
                                onMenu && "bg-white",
                            )}
                            style={{
                                elevation: 10,
                                ...(onMenu
                                    ? {}
                                    : {
                                          backgroundColor:
                                              primaryColor ?? "#6366f1",
                                      }),
                            }}
                            onPress={() => {
                                CartStore.getState().resetOrder();
                                handlePageChange("/menu");
                            }}
                        >
                            <Plus
                                color={
                                    onMenu
                                        ? (primaryColor ?? "#000")
                                        : (primaryText ?? "#fff")
                                }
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
                        </Pressable>
                    )}
                </View>
            </View>
        </SafeAreaView>
    );
}
