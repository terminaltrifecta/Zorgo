import { Fragment, useEffect } from "react";
import {
    ActivityIndicator,
    Pressable,
    StyleSheet,
    useWindowDimensions,
    View,
    Text,
    ScrollView,
} from "react-native";
import Animated, {
    useAnimatedStyle,
    useSharedValue,
    withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChevronLeft, LogOut } from "lucide-react-native";
import { AuthStore, type AuthState } from "@zorgo/universal/store/AuthStore";

import { markPreferAccountPickerOnNextSignIn } from "../utils/mobileAuth";
import type { MobilePage, MobileScope } from "../navigation/pages";

const SPACING = 8;

interface NavMenuProps {
    visible: boolean;
    onClose: () => void;
    pages: Record<MobileScope, MobilePage[][]>;
    currentScope: MobileScope;
    currentCategory: number;
    setCurrentCategory: (category: number) => void;
    currentPage: number;
    setCurrentPage: (page: number) => void;
    showBackButton: boolean;
    goBackText: string;
    onGoBack: () => void;
}

export default function NavMenu({
    visible,
    onClose,
    pages,
    currentScope,
    currentCategory,
    setCurrentCategory,
    currentPage,
    setCurrentPage,
    showBackButton,
    goBackText,
    onGoBack,
}: NavMenuProps) {
    const loading = AuthStore((state: AuthState) => state.loading);
    const signOut = AuthStore((state: AuthState) => state.signOut);

    const handleSignOut = () => {
        markPreferAccountPickerOnNextSignIn();
        onClose();
        void signOut();
    };

    const { height: screenHeight } = useWindowDimensions();
    const insets = useSafeAreaInsets();
    const menuHeight = screenHeight * 0.75;
    const bottomOffset = SPACING + insets.bottom;
    const hiddenTranslateY = menuHeight + bottomOffset;

    const translateY = useSharedValue(hiddenTranslateY);
    const backdropOpacity = useSharedValue(0);

    useEffect(() => {
        if (visible) {
            translateY.value = withTiming(0, { duration: 300 });
            backdropOpacity.value = withTiming(1, { duration: 300 });
        } else {
            translateY.value = withTiming(hiddenTranslateY, { duration: 300 });
            backdropOpacity.value = withTiming(0, { duration: 300 });
        }
    }, [visible, hiddenTranslateY, translateY, backdropOpacity]);

    const panelStyle = useAnimatedStyle(() => ({
        transform: [{ translateY: translateY.value }],
    }));

    const backdropStyle = useAnimatedStyle(() => ({
        opacity: backdropOpacity.value * 0.5,
    }));

    return (
        <View
            pointerEvents={visible ? "box-none" : "none"}
            style={[StyleSheet.absoluteFill, { overflow: "hidden" }]}
        >
            <Pressable
                onPress={onClose}
                style={StyleSheet.absoluteFill}
                accessibilityLabel="Close menu"
            >
                <Animated.View
                    style={[
                        StyleSheet.absoluteFill,
                        { backgroundColor: "#1E1E24" },
                        backdropStyle,
                    ]}
                />
            </Pressable>

            <Animated.View
                style={[
                    {
                        position: "absolute",
                        left: SPACING,
                        right: SPACING,
                        bottom: bottomOffset,
                        height: menuHeight,
                        backgroundColor: "#151519",
                        borderRadius: 24,
                    },
                    panelStyle,
                ]}
                className="p-8 border-0 border-white/10"
            >
                {showBackButton ? (
                    <Pressable
                        onPress={onGoBack}
                        className="flex-row items-center gap-2 mb-8"
                    >
                        <ChevronLeft size={30} color="white" />
                        <Text className="text-white text-xl font-semibold">
                            {goBackText}
                        </Text>
                    </Pressable>
                ) : (
                    <View className="mb-8" />
                )}
                <ScrollView className="flex-1">
                    <View className="flex-1 gap-4">
                        {pages[currentScope].map(
                            (category, categoryIndex: number) => (
                                <Fragment key={categoryIndex}>
                                    {category.map(
                                        (page, pageIndex: number) => {
                                            const Icon = page.icon;
                                            return (
                                                <Pressable
                                                    key={page.name}
                                                    onPress={() => {
                                                        setCurrentPage(
                                                            pageIndex,
                                                        );
                                                        setCurrentCategory(
                                                            categoryIndex,
                                                        );
                                                        onClose();
                                                    }}
                                                    className={
                                                        "flex-row items-center gap-3 p-3 pl-4 rounded-2xl " +
                                                        (pageIndex ===
                                                            currentPage &&
                                                        categoryIndex ===
                                                            currentCategory
                                                            ? "bg-white/5"
                                                            : "opacity-50")
                                                    }
                                                >
                                                    <Icon
                                                        size={30}
                                                        color="white"
                                                    />
                                                    <Text className="text-white text-xl font-medium">
                                                        {page.name}
                                                    </Text>
                                                </Pressable>
                                            );
                                        },
                                    )}
                                    {categoryIndex <
                                        pages[currentScope].length - 1 && (
                                        <View className="h-px w-full bg-white/10" />
                                    )}
                                </Fragment>
                            ),
                        )}
                        <View className="h-px w-full bg-white/10" />
                        <Pressable
                            onPress={handleSignOut}
                            disabled={loading}
                            className="flex-row items-center gap-3 p-3 pl-4"
                        >
                            {loading ? (
                                <ActivityIndicator color="rgb(255,100,100)" />
                            ) : (
                                <LogOut size={30} color="rgb(255,100,100)" />
                            )}
                            <Text className="text-[rgb(255,100,100)] text-xl font-medium">
                                Log out
                            </Text>
                        </Pressable>
                    </View>
                </ScrollView>
            </Animated.View>
        </View>
    );
}
