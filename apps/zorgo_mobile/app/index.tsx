import { View, Text, Pressable } from "react-native";
import { Image } from "expo-image";
import {
    SafeAreaView,
    useSafeAreaInsets,
} from "react-native-safe-area-context";
import BottomModal from "@/components/BottomModal";
import Navbar from "@/components/Navbar";

import {
    BarChart3,
    Receipt,
    Building2,
    Calendar,
    Package,
    ChefHat,
    HomeIcon,
    Star,
    Carrot,
    Cake,
    Bot,
    TabletSmartphone,
    MenuIcon,
    XIcon,
    UtensilsCrossed,
    UserCircle,
} from "lucide-react-native";

import PageOne from "./pages/PageOne";
import { useState } from "react";
import AccountPage from "./pages/AccountPage";
import SessionStore from "@zorgo/native/store/SessionStore";
import { ActivityIndicator } from "react-native";
import { theme } from "../constants/theme";

const screenStyle = { flex: 1 as const, backgroundColor: theme.primaryBg };

const pages = [
    {
        name: "Overview",
        icon: <HomeIcon color="white" strokeWidth={2} width={30} height={30} />,
        component: <PageOne />,
    },

    {
        name: "Menu",
        icon: <ChefHat color="white" strokeWidth={2} width={30} height={30} />,
        component: <PageOne />,
    },

    {
        name: "Promotions",
        icon: <Star color="white" strokeWidth={2} width={30} height={30} />,
        component: <PageOne />,
    },

    {
        name: "Skills",
        icon: <Bot color="white" strokeWidth={2} width={30} height={30} />,
        component: <PageOne />,
    },

    {
        name: "Components",
        icon: <Package color="white" strokeWidth={2} width={30} height={30} />,
        component: <PageOne />,
    },

    {
        name: "Franchise",
        icon: (
            <Building2 color="white" strokeWidth={2} width={30} height={30} />
        ),
        component: <PageOne />,
    },

    {
        name: "Devices",
        icon: (
            <TabletSmartphone
                color="white"
                strokeWidth={2}
                width={30}
                height={30}
            />
        ),
        component: <PageOne />,
    },

    {
        name: "Receipts",
        icon: <Receipt color="white" strokeWidth={2} width={30} height={30} />,
        component: <PageOne />,
    },

    {
        name: "Account",
        icon: (
            <UserCircle color="white" strokeWidth={2} width={30} height={30} />
        ),
        component: <AccountPage />,
    },
];

export default function HomeScreen() {
    const [currentPage, setCurrentPage] = useState(0);
    const [modalVisible, setModalVisible] = useState(false);
    const [signingIn, setSigningIn] = useState(false);
    const [signInError, setSignInError] = useState<string | null>(null);

    const user = SessionStore((state) => state.user);
    const authBootstrapStatus = SessionStore(
        (state) => state.authBootstrapStatus,
    );
    const signIn = SessionStore((state) => state.signIn);

    const insets = useSafeAreaInsets();
    const signedIn = user != null;
    const authLoading =
        authBootstrapStatus === "loading" ||
        authBootstrapStatus === "idle";

    const handleSignIn = async () => {
        setSignInError(null);
        setSigningIn(true);
        try {
            await signIn();
        } catch (error) {
            const message =
                error instanceof Error
                    ? error.message
                    : "Sign in failed. Please try again.";
            if (!message.toLowerCase().includes("cancelled")) {
                setSignInError(message);
            }
        } finally {
            setSigningIn(false);
        }
    };

    if (authLoading) {
        return (
            <SafeAreaView
                className="flex-1 items-center justify-center bg-primaryBg"
                style={screenStyle}
            >
                <ActivityIndicator color={theme.white} size="large" />
            </SafeAreaView>
        );
    }

    if (!signedIn) {
        return (
            <SafeAreaView
                className="flex-1 items-center gap-10 bg-primaryBg"
                style={screenStyle}
            >
                <View className="gap-4 flex-row items-center flex-1">
                    <Image
                        source={require("../assets/images/branding/zorgo-logo-white.png")}
                        style={{ width: 35, height: 35 }}
                    />
                    <Text
                        className="text-white text-4xl font-bold"
                        style={{ color: theme.white }}
                    >
                        Zorgo
                    </Text>
                </View>
                <Pressable
                    className="bg-white rounded-full px-4 py-2 min-w-[220px] items-center"
                    onPress={() => void handleSignIn()}
                    disabled={signingIn}
                    style={{ opacity: signingIn ? 0.7 : 1, backgroundColor: theme.white }}
                >
                    {signingIn ? (
                        <ActivityIndicator color={theme.primaryBg} />
                    ) : (
                        <Text
                            className="text-primaryBg font-semibold text-lg"
                            style={{ color: theme.primaryBg }}
                        >
                            Sign in with Google
                        </Text>
                    )}
                </Pressable>
                {signInError ? (
                    <Text
                        className="text-red-400 text-center px-8"
                        style={{ color: "#f87171" }}
                    >
                        {signInError}
                    </Text>
                ) : null}
                <Text
                    className="text-white text-md opacity-25 text-center"
                    style={{ color: theme.white, opacity: 0.25 }}
                >
                    Make an account at
                    {"\n"}zorgotech.com
                    {"\n"}
                    (best on a computer)
                </Text>
            </SafeAreaView>
        );
    }
    return (
        <View className="flex-1 bg-primaryBg" style={screenStyle}>
            <SafeAreaView edges={["top", "left", "right"]} className="flex-1">
                <View className="flex-1 p-8">
                    {pages[currentPage].component}
                </View>
            </SafeAreaView>

            <View
                className="bg-darkerBg"
                style={{
                    paddingBottom: insets.bottom,
                    backgroundColor: theme.darkerBg,
                }}
            >
                <Navbar
                    pages={pages}
                    currentPage={currentPage}
                    setCurrentPage={setCurrentPage}
                    onBackPress={() => setModalVisible(true)}
                />
            </View>

            <BottomModal
                pages={pages}
                currentPage={currentPage}
                setCurrentPage={setCurrentPage}
                visible={modalVisible}
                onClose={() => setModalVisible(false)}
            />
        </View>
    );
}
