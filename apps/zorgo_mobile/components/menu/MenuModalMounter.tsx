import { useEffect, useState } from "react";
import { Dimensions, Pressable, View } from "react-native";
import Animated, {
    runOnJS,
    useAnimatedStyle,
    useSharedValue,
    withTiming,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { useModalStore } from "@zorgo/universal/store/ModalStore";
import type { ModalInstance } from "@zorgo/universal/store/ModalStore";
import { CategoryModal } from "./CategoryModal";
import { ItemModal } from "./ItemModal";
import { ItemVariantModal } from "./ItemVariantModal";
import { RuleModal } from "./RuleModal";
import { PromotionModal } from "../promotions/PromotionModal";
import { ComponentModal } from "../component/ComponentModal";
import { LocationModal } from "../franchise/LocationModal";
import { DeviceModal } from "../devices/DeviceModal";

export {
    openCategoryModal,
    openItemModal,
    openItemVariantModal,
    openRuleModal,
} from "./menuModalHelpers";

export { openPromotionModal } from "../promotions/promotionModalHelpers";
export { openComponentModal } from "../component/componentModalHelpers";
export {
    openLocationModal,
    openNewLocationModal,
} from "../franchise/locationModalHelpers";
export { openDeviceModal } from "../devices/deviceModalHelpers";

const { height: SCREEN_HEIGHT } = Dimensions.get("window");

const MODAL_COMPONENTS: Record<string, React.ComponentType<any>> = {
    CATEGORY_MODAL: CategoryModal,
    ITEM_MODAL: ItemModal,
    ITEM_VARIANT_MODAL: ItemVariantModal,
    RULE_MODAL: RuleModal,
    PROMOTION_MODAL: PromotionModal,
    COMPONENT_MODAL: ComponentModal,
    LOCATION_MODAL: LocationModal,
    DEVICE_MODAL: DeviceModal,
};

const APP_MODAL_TYPES = new Set(Object.keys(MODAL_COMPONENTS));

export function MenuModalMounter() {
    const stack = useModalStore((state) => state.stack);
    const goBack = useModalStore((state) => state.goBack);

    const menuStack = stack.filter((modal) => APP_MODAL_TYPES.has(modal.type));
    const currentModal = menuStack[menuStack.length - 1];
    const isOpen = menuStack.length > 0;

    const [presentedModal, setPresentedModal] = useState<ModalInstance | null>(
        null,
    );

    const translateY = useSharedValue(SCREEN_HEIGHT);
    const backdropOpacity = useSharedValue(0);
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        if (currentModal) {
            setPresentedModal(currentModal);
        }
    }, [currentModal]);

    useEffect(() => {
        if (isOpen) {
            setMounted(true);
            translateY.value = withTiming(0, { duration: 280 });
            backdropOpacity.value = withTiming(1, { duration: 280 });
        } else if (mounted) {
            translateY.value = withTiming(
                SCREEN_HEIGHT,
                { duration: 240 },
                (finished) => {
                    if (finished) {
                        runOnJS(setMounted)(false);
                        runOnJS(setPresentedModal)(null);
                    }
                },
            );
            backdropOpacity.value = withTiming(0, { duration: 240 });
        }
    }, [isOpen, mounted, translateY, backdropOpacity]);

    const sheetStyle = useAnimatedStyle(() => ({
        transform: [{ translateY: translateY.value }],
    }));

    const backdropStyle = useAnimatedStyle(() => ({
        opacity: backdropOpacity.value,
    }));

    const dismiss = () => {
        if (isOpen) goBack();
    };

    const modalToRender = currentModal ?? presentedModal;
    const Component = modalToRender
        ? MODAL_COMPONENTS[modalToRender.type]
        : null;

    if (!mounted || !modalToRender || !Component) {
        return null;
    }

    return (
        <View className="absolute inset-0 z-[100]" pointerEvents="box-none">
            <Pressable className="absolute inset-0" onPress={dismiss}>
                <Animated.View
                    style={backdropStyle}
                    className="absolute inset-0 bg-primaryBg/50"
                />
            </Pressable>

            <Animated.View
                style={[{ height: SCREEN_HEIGHT }, sheetStyle]}
                className="absolute bottom-0 left-0 right-0 bg-primaryBg rounded-t-2xl overflow-hidden"
            >
                <SafeAreaView
                    className="flex-1"
                    edges={["left", "right", "bottom"]}
                >
                    <Component
                        key={`${modalToRender.type}-${menuStack.length}`}
                        {...modalToRender.props}
                    />
                </SafeAreaView>
            </Animated.View>
        </View>
    );
}
