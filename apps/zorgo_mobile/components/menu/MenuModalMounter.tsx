import { Pressable, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useModalStore } from "@zorgo/universal/store/ModalStore";
import { X } from "lucide-react-native";
import { CategoryModal } from "./CategoryModal";
import { ItemModal } from "./ItemModal";
import { ItemVariantModal } from "./ItemVariantModal";
import { RuleModal } from "./RuleModal";

export {
    openCategoryModal,
    openItemModal,
    openItemVariantModal,
    openRuleModal,
} from "./menuModalHelpers";

const MODAL_COMPONENTS: Record<string, React.ComponentType<any>> = {
    CATEGORY_MODAL: CategoryModal,
    ITEM_MODAL: ItemModal,
    ITEM_VARIANT_MODAL: ItemVariantModal,
    RULE_MODAL: RuleModal,
};

const MENU_MODAL_TYPES = new Set(Object.keys(MODAL_COMPONENTS));

export function MenuModalMounter() {
    const stack = useModalStore((state) => state.stack);
    const close = useModalStore((state) => state.close);

    const menuStack = stack.filter((modal) => MENU_MODAL_TYPES.has(modal.type));
    const currentModal = menuStack[menuStack.length - 1];
    const Component = currentModal ? MODAL_COMPONENTS[currentModal.type] : null;

    if (!currentModal || !Component) return null;

    return (
        <View className="absolute inset-0 z-[100] bg-primaryBg">
            <SafeAreaView className="flex-1" edges={["top", "left", "right", "bottom"]}>
                <View className="flex-1 p-6">
                    <Pressable
                        className="self-end mb-4 rounded-full bg-lighterBg p-3"
                        onPress={close}
                    >
                        <X color="white" size={22} />
                    </Pressable>
                    <View className="flex-1">
                        <Component {...currentModal.props} />
                    </View>
                </View>
            </SafeAreaView>
        </View>
    );
}
