import "../../global.css";
import {
    Text,
    TouchableOpacity,
    FlatList,
    View,
    Pressable,
    ActivityIndicator,
    Settings,
} from "react-native";
import { useCallback, useEffect, useState } from "react";
import * as ScreenOrientation from "expo-screen-orientation";
import { router, usePathname } from "expo-router";
import { Platform } from "react-native";

import CalendarModal from "../components/CalendarModal";
import { SafeAreaView } from "react-native-safe-area-context";
import { addHours, format, startOfDay, subDays } from "date-fns";
import useOrderStore from "@zorgo/universal/store/OrderStore";
import {
    BrandingStore,
    calculateOrderTotal,
    CartStore,
    LocationStore,
    MenuStore,
    useLocationStore,
} from "@zorgo/universal";
import {
    Plus,
    GoogleCircleSolid,
    MapPin,
    Calendar,
    NavArrowLeftSolid,
    NavArrowRightSolid,
    DataTransferBoth,
    Home,
    User,
    Wrench,
    PageFlip,
} from "iconoir-react-native";

import { useGetOrders } from "@zorgo/universal/store/OrderStore";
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

const SettingsPageButtons = () => {
    return <View className="ml-auto flex-row items-center gap-4"></View>;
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
        handleAddOrderAndPay();
    }, [activeSessionId, handleAddOrderAndPay]);

    const handleOpenDrawerAndContinue = useCallback(
        async (startingCash: number) => {
            if (!locationId) return;
            setIsOpeningDrawer(true);
            try {
                await openSession(locationId, startingCash);
                if (useCashStore.getState().activeSessionId) {
                    setShowOpenDrawerModal(false);
                    handleAddOrderAndPay();
                }
            } finally {
                setIsOpeningDrawer(false);
            }
        },
        [locationId, openSession, handleAddOrderAndPay],
    );

    return (
        <View className="ml-auto flex-row items-center gap-4">
            {/* customer button */}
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
            {/* order type button */}
            <TabSelect
                selected={3 - orderTypeId}
                values={["To Go", "Dine In"]}
                funcs={[2, 1].map(
                    (id) => () => CartStore.getState().setOrderType(id),
                )}
            />
            {/* continue button */}
            <Pressable
                className={twMerge(
                    "flex-row border-2 border-faintWhite justify-center items-center p-3 px-5 rounded-xl",
                    disabled && "opacity-20",
                )}
                onPress={handleContinue}
                disabled={disabled}
                style={{ elevation: 5, backgroundColor: primaryColor }}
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

const ORDER_STATUS_OPTIONS = [
    { label: "Preparing", value: 1 },
    { label: "Ready", value: 2 },
    { label: "Served", value: 3 },
    { label: "Removed", value: 4 },
] as const;

const OrderPageButtons = ({
    primaryColor,
    primaryText,
}: {
    primaryColor: string;
    primaryText: string;
}) => {
    const handlePageChange = (page: string) => {
        router.navigate(page as any);
    };

    const statusFilter = useOrderStore((state) => state.statusFilter);
    const setStatusFilter = useOrderStore((state) => state.setStatusFilter);

    return (
        <View className="ml-auto flex-row items-center gap-4">
            {/* status filter */}
            <TabSelect
                selected={statusFilter}
                values={ORDER_STATUS_OPTIONS.map((opt) => opt.label)}
                funcs={ORDER_STATUS_OPTIONS.map(
                    (opt) => () => setStatusFilter(opt.value),
                )}
            />
            {/* new order button */}
            <Pressable
                className="w-[150px] gap-2 flex h-14 rounded-xl items-center justify-center flex-row border-2 border-faintWhite"
                style={{ backgroundColor: primaryColor, elevation: 10 }}
                onPress={() => {
                    CartStore.getState().resetOrder();
                    handlePageChange("/menu");
                }}
            >
                <Plus
                    color={primaryText}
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
    );
};

export default function BottomNavbar() {
    const startDate = useOrderStore((state) => state.startDate);
    const primaryColor = BrandingStore(
        (state) => state.branding?.primary_color,
    );
    const primaryText = BrandingStore((state) => state.branding?.primary_text);
    const user = LocationStore((state) => state.user);
    const device = LocationStore((state) => state.device);
    const selectedLocation = LocationStore((state) => state.selectedLocation);
    const locationId = selectedLocation?.location_id ?? null;
    const [calendarOpen, setCalendarOpen] = useState(false);

    const [loadingOrders, setLoadingOrders] = useState(false);

    const activePage = usePathname();

    const handlePageChange = (page: string) => {
        router.navigate(page as any);
    };

    const buttons = {
        "/": (
            <OrderPageButtons
                primaryColor={primaryColor}
                primaryText={primaryText}
            />
        ),
        "/settings": <SettingsPageButtons />,
        "/menu": <MenuPageButtons />,
    };

    return (
        <SafeAreaView edges={["bottom"]} className="bg-darkerBg">
            {/* Navbar */}
            <View className="p-4 flex-row items-center gap-4 bg-darkerBg border-t border-faintWhite">
                {/* page links */}
                <View className="flex-row items-center gap-8 ml-4 py-4">
                    <Pressable
                        className={twMerge(
                            "flex-row items-center gap-2",
                            activePage !== "/" && "opacity-50",
                        )}
                        onPress={() => handlePageChange("/")}
                    >
                        <PageFlip
                            color="white"
                            strokeWidth={2}
                            width={24}
                            height={24}
                        />
                        <Text className="text-white text-2xl">Orders</Text>
                    </Pressable>

                    <Pressable
                        className={twMerge(
                            "flex-row items-center gap-2",
                            activePage !== "/settings" && "opacity-50",
                        )}
                        onPress={() => handlePageChange("/settings")}
                    >
                        <Wrench
                            color="white"
                            strokeWidth={2}
                            width={24}
                            height={24}
                        />
                        <Text className="text-white text-2xl">Settings</Text>
                    </Pressable>
                </View>
                {buttons[activePage as keyof typeof buttons]}
            </View>
        </SafeAreaView>
    );
}
