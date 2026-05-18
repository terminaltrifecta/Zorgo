import { View } from "react-native";
import {
    SafeAreaView,
    useSafeAreaInsets,
} from "react-native-safe-area-context";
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
} from "lucide-react-native";

import PageOne from "./pages/PageOne";
import { useState } from "react";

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
];

export default function HomeScreen() {
    const [currentPage, setCurrentPage] = useState(0);

    const insets = useSafeAreaInsets();

    return (
        <View className="flex-1 bg-primaryBg">
            <SafeAreaView edges={["top", "left", "right"]} className="flex-1">
                <View className="flex-1 p-8">
                    {pages[currentPage].component}
                </View>
            </SafeAreaView>

            <View
                className="bg-darkerBg"
                style={{ paddingBottom: insets.bottom }}
            >
                <Navbar
                    pages={pages}
                    currentPage={currentPage}
                    setCurrentPage={setCurrentPage}
                />
            </View>
        </View>
    );
}
