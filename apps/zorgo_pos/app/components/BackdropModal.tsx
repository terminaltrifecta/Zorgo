import type { PropsWithChildren } from "react";
import {
    Modal,
    Pressable,
    View,
    type ModalProps,
    type StyleProp,
    type ViewStyle,
} from "react-native";

type BackdropModalProps = PropsWithChildren<{
    visible: boolean;
    onClose: () => void;
    dismissible?: boolean;
    animationType?: ModalProps["animationType"];
    overlayStyle?: StyleProp<ViewStyle>;
    contentStyle?: StyleProp<ViewStyle>;
}>;

export default function BackdropModal({
    visible,
    onClose,
    dismissible = true,
    animationType = "fade",
    overlayStyle,
    contentStyle,
    children,
}: BackdropModalProps) {
    return (
        <Modal
            visible={visible}
            transparent
            animationType={animationType}
            onRequestClose={() => {
                if (dismissible) {
                    onClose();
                }
            }}
            statusBarTranslucent
        >
            <View
                className="flex-1 items-center justify-center"
                style={[
                    { backgroundColor: "rgba(0,0,0,0.6)" },
                    overlayStyle,
                ]}
            >
                <Pressable
                    className="absolute inset-0"
                    onPress={dismissible ? onClose : undefined}
                />
                <View style={contentStyle}>{children}</View>
            </View>
        </Modal>
    );
}
