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
import { createElement, useCallback, useEffect, useState } from "react";
import type { ComponentType, ReactNode } from "react";
import {
    PageNavigationProvider,
} from "@/components/PageNavigation";

import SessionStore from "@zorgo/native/store/SessionStore";
import { ActivityIndicator } from "react-native";
import { theme } from "../constants/theme";
import { supabase } from "@zorgo/native/utils/supabase";
import {
    FranchiseStatus,
    FranchiseStatusSchema,
} from "@zorgo/universal/schemas";
import PermissionPage from "./pages/PermissionPage";

// page imports
import OverviewPage from "./pages/OverviewPage";
import AccountPage from "./pages/AccountPage";
import MenuPage from "./pages/MenuPage";
import PromotionsPage from "./pages/PromotionsPage";
import ComponentsPage from "./pages/ComponentsPage";
import FranchisePage from "./pages/FranchisePage";
import DevicesPage from "./pages/Devices";
import { MenuModalMounter } from "@/components/menu/MenuModalMounter";

const screenStyle = { flex: 1 as const, backgroundColor: theme.darkerBg };

type AppPage = {
    name: string;
    icon: ReactNode;
    Component: ComponentType;
};

// Central tab/page configuration used by both Navbar and BottomModal.
const pages: AppPage[] = [
    {
        name: "Overview",
        icon: <HomeIcon color="white" strokeWidth={2} width={30} height={30} />,
        Component: OverviewPage,
    },

    {
        name: "Menu",
        icon: <ChefHat color="white" strokeWidth={2} width={30} height={30} />,
        Component: MenuPage,
    },

    {
        name: "Promotions",
        icon: <Star color="white" strokeWidth={2} width={30} height={30} />,
        Component: PromotionsPage,
    },

    /*{
        name: "Skills",
        icon: <Bot color="white" strokeWidth={2} width={30} height={30} />,
        component: <PageOne />,
    },*/

    {
        name: "Components",
        icon: <Package color="white" strokeWidth={2} width={30} height={30} />,
        Component: ComponentsPage,
    },

    {
        name: "Franchise",
        icon: (
            <Building2 color="white" strokeWidth={2} width={30} height={30} />
        ),
        Component: FranchisePage,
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
        Component: DevicesPage,
    },

    /*{
        name: "Receipts",
        icon: <Receipt color="white" strokeWidth={2} width={30} height={30} />,
        component: <PageOne />,
    },*/

    {
        name: "Account",
        icon: (
            <UserCircle color="white" strokeWidth={2} width={30} height={30} />
        ),
        Component: AccountPage,
    },
];

export default function HomeScreen() {
    // Local UI state for tab selection, modal visibility, and sign-in UX.
    const [currentPage, setCurrentPage] = useState(0);
    const [renderedPage, setRenderedPage] = useState<number | null>(0);
    const [pageNavigating, setPageNavigating] = useState(false);
    const [navigationEpoch, setNavigationEpoch] = useState(0);
    const [modalVisible, setModalVisible] = useState(false);
    const [signingIn, setSigningIn] = useState(false);
    const [signInError, setSignInError] = useState<string | null>(null);

    // Auth state comes from the shared native SessionStore.
    const user = SessionStore((state) => state.user);
    const authBootstrapStatus = SessionStore(
        (state) => state.authBootstrapStatus,
    );
    const signIn = SessionStore((state) => state.signIn);

    const insets = useSafeAreaInsets();
    const signedIn = user != null;
    const authLoading =
        authBootstrapStatus === "loading" || authBootstrapStatus === "idle";
    // Mirrors site access states; non-healthy users are sent to PermissionPage.
    const [franchiseStatus, setFranchiseStatus] =
        useState<FranchiseStatus>("guest");
    const [statusLoading, setStatusLoading] = useState(false);

    useEffect(() => {
        // Reset status when user signs out so we don't show stale access data.
        if (!user?.id) {
            setFranchiseStatus("guest");
            setStatusLoading(false);
            return;
        }

        let cancelled = false;

        const resolveFranchiseStatus = async () => {
            setStatusLoading(true);
            try {
                // Fast-path: any matching permission row means the account is healthy.
                const { data: perms, error: permErr } = await supabase
                    .from("permissions")
                    .select("id")
                    .eq("user_id", user.id)
                    .limit(1);

                if (!permErr && perms && perms.length > 0) {
                    if (!cancelled) {
                        setFranchiseStatus("healthy");
                    }
                    return;
                }

                // Otherwise map requests.status to one of the franchise status values.
                const { data: req, error: reqErr } = await supabase
                    .from("requests")
                    .select("status")
                    .eq("user_id", user.id)
                    .maybeSingle();

                if (reqErr || !req) {
                    if (!cancelled) {
                        setFranchiseStatus("guest");
                    }
                    return;
                }

                const status = FranchiseStatusSchema.parse(req.status);
                if (!cancelled) {
                    setFranchiseStatus(status);
                }
            } catch {
                // Default to guest on unexpected errors to keep behavior safe.
                if (!cancelled) {
                    setFranchiseStatus("guest");
                }
            } finally {
                if (!cancelled) {
                    setStatusLoading(false);
                }
            }
        };

        void resolveFranchiseStatus();

        return () => {
            cancelled = true;
        };
    }, [user?.id]);

    const navigateToPage = useCallback(
        (index: number) => {
            if (index === currentPage) return;

            setCurrentPage(index);
            setPageNavigating(true);
            setNavigationEpoch((epoch) => epoch + 1);
            setRenderedPage(null);

            requestAnimationFrame(() => {
                setRenderedPage(index);
            });
        },
        [currentPage],
    );

    const handlePageReady = useCallback(() => {
        setPageNavigating(false);
    }, []);

    // Kicks off OAuth sign-in and surfaces non-cancel errors to the user.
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

    // Block UI while auth bootstrap runs (session restore, initial auth listener updates).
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

    // Unauthenticated users see the sign-in screen.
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
                    style={{
                        opacity: signingIn ? 0.7 : 1,
                        backgroundColor: theme.white,
                    }}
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

    // Signed-in users wait briefly while we resolve access state.
    if (statusLoading) {
        return (
            <SafeAreaView
                className="flex-1 items-center justify-center bg-primaryBg"
                style={screenStyle}
            >
                <ActivityIndicator color={theme.white} size="large" />
            </SafeAreaView>
        );
    }

    // Any non-healthy account state is routed to a single access-denied screen.
    if (franchiseStatus !== "healthy") {
        return (
            <SafeAreaView className="flex-1 bg-primaryBg" style={screenStyle}>
                <PermissionPage />
            </SafeAreaView>
        );
    }

    // Main authenticated app shell.
    return (
        <View className="flex-1 bg-darkerBg" style={screenStyle}>
            <SafeAreaView edges={["top", "left", "right"]} className="flex-1">
                <View className="flex-1 p-8 pb-0">
                    {renderedPage !== null ? (
                        <PageNavigationProvider
                            navigationEpoch={navigationEpoch}
                            onPageReady={handlePageReady}
                        >
                            <View
                                className="flex-1"
                                style={{
                                    opacity: pageNavigating ? 0 : 1,
                                }}
                                pointerEvents={
                                    pageNavigating ? "none" : "auto"
                                }
                            >
                                {createElement(pages[renderedPage].Component)}
                            </View>
                        </PageNavigationProvider>
                    ) : null}
                    {pageNavigating ? (
                        <View className="absolute inset-0 items-center justify-center">
                            <ActivityIndicator
                                color={theme.white}
                                size="large"
                            />
                        </View>
                    ) : null}
                </View>
            </SafeAreaView>

            {/* Bottom navigation stays above device safe-area inset. */}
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
                    onNavigate={navigateToPage}
                    onBackPress={() => setModalVisible(true)}
                />
            </View>

            {/* Secondary page picker modal opened via Navbar back/menu action. */}
            <BottomModal
                pages={pages}
                currentPage={currentPage}
                onNavigate={navigateToPage}
                visible={modalVisible}
                onClose={() => setModalVisible(false)}
            />

            <MenuModalMounter />
        </View>
    );
}
