import { useState } from "react";
import { View } from "react-native";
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

import ExamplePage from "./pages/ExamplePage";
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

    return (
        <View className="flex-1 bg-primaryBg px-4 pb-4" style={{ flex: 1 }}>
            <ExamplePage />
            <Navbar
                pagesInCategory={pages[currentScope][currentCategory]}
                currentPage={currentPage}
                setCurrentPage={setCurrentPage}
            />
        </View>
    );
}
