import { useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AuthStore, type AuthState } from "@zorgo/universal/store/AuthStore";
import {
    Bot,
    Building2,
    ChefHat,
    CircleDollarSign,
    LayoutGrid,
    MapPin,
    Package,
    Palette,
    Settings,
    Star,
    TabletSmartphone,
    UtensilsCrossed,
} from "lucide-react-native";

// page imports
import ExamplePage from "./pages/ExamplePage";
import SignInPage from "./pages/sign-in/SignInPage";
import NotApprovedPage from "./pages/not-approved/NotApprovedPage";

// navigation
import NavMenu from "./components/NavMenu";
import Navbar from "./components/Navbar";

export default function AppShell() {
    const accountPages = [
        [{ name: "Franchises", icon: Building2, page: ExamplePage }],
    ];
    const franchisePages = [
        [
            { name: "Locations", icon: MapPin, page: ExamplePage },
            { name: "Details", icon: Palette, page: ExamplePage },
            { name: "Performance", icon: CircleDollarSign, page: ExamplePage },
        ],
        [
            { name: "Menu", icon: ChefHat, page: ExamplePage },
            { name: "Components", icon: Package, page: ExamplePage },
            { name: "Catering", icon: UtensilsCrossed, page: ExamplePage },
        ],
        [
            { name: "Promotions", icon: Star, page: ExamplePage },
            { name: "Skills", icon: Bot, page: ExamplePage },
        ],
    ];

    const locationPages = [
        [
            { name: "Configure Location", icon: Settings, page: ExamplePage },
            { name: "Performance", icon: CircleDollarSign, page: ExamplePage },
        ],
        [
            { name: "Ingredient Inventory", icon: Package, page: ExamplePage },
            { name: "Batch Prep", icon: ChefHat, page: ExamplePage },
        ],
        [
            { name: "Devices", icon: TabletSmartphone, page: ExamplePage },
            { name: "Tables", icon: LayoutGrid, page: ExamplePage },
        ],
    ];

    const pages = {
        Account: accountPages,
        Franchise: franchisePages,
        Location: locationPages,
    };

    const [currentScope, setCurrentScope] = useState<
        "Account" | "Franchise" | "Location"
    >("Franchise");
    const [currentCategory, setCurrentCategory] = useState(0);
    const [currentPage, setCurrentPage] = useState(0);
    const [menuOpen, setMenuOpen] = useState(false);
    const insets = useSafeAreaInsets();

    const user = AuthStore((state: AuthState) => state.user);
    const loading = AuthStore((state: AuthState) => state.loading);
    const isInitialized = AuthStore((state: AuthState) => state.isInitialized);
    const franchiseStatus = AuthStore(
        (state: AuthState) => state.franchiseStatus,
    );
    const franchiseStatusResolved = AuthStore(
        (state: AuthState) => state.franchiseStatusResolved,
    );

    if (!isInitialized || loading || (user && !franchiseStatusResolved)) {
        return (
            <View className="flex-1 bg-primaryBg items-center justify-center">
                <ActivityIndicator size="large" color="#ffffff" />
            </View>
        );
    }

    if (!user) {
        return <SignInPage />;
    }

    if (franchiseStatus !== "healthy") {
        return <NotApprovedPage />;
    }

    return (
        <View className="flex-1 bg-primaryBg" style={{ flex: 1 }}>
            <View className="flex-1">
                <ExamplePage />
            </View>
            <View className="px-2" style={{ paddingBottom: 8 + insets.bottom }}>
                <Navbar
                    pagesInCategory={pages[currentScope][currentCategory]}
                    currentPage={currentPage}
                    setCurrentPage={setCurrentPage}
                    onMenuPress={() => setMenuOpen(true)}
                />
            </View>
            <NavMenu
                visible={menuOpen}
                onClose={() => setMenuOpen(false)}
                pages={pages}
                currentScope={currentScope}
                currentCategory={currentCategory}
                currentPage={currentPage}
                setCurrentCategory={setCurrentCategory}
                setCurrentPage={setCurrentPage}
            />
        </View>
    );
}
