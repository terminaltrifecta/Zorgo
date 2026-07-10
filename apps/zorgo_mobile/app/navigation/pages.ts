import type { ComponentType } from "react";
import type { LucideIcon } from "lucide-react-native";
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

import ExamplePage from "../pages/ExamplePage";
import FranchisesPage from "../pages/franchises/FranchisesPage";
import LocationsPage from "../pages/locations/LocationsPage";

export type MobileScope = "Account" | "Franchise" | "Location";

export interface MobilePage {
    name: string;
    icon: LucideIcon;
    page: ComponentType;
}

export const mobilePages: Record<MobileScope, MobilePage[][]> = {
    Account: [[{ name: "Franchises", icon: Building2, page: FranchisesPage }]],
    Franchise: [
        [
            { name: "Locations", icon: MapPin, page: LocationsPage },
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
    ],
    Location: [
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
    ],
};

export function navScopeToMobileScope(
    navScope: "account" | "franchise" | "location",
): MobileScope {
    if (navScope === "account") return "Account";
    if (navScope === "location") return "Location";
    return "Franchise";
}

export const defaultPageForScope: Record<
    MobileScope,
    { category: number; page: number }
> = {
    Account: { category: 0, page: 0 },
    Franchise: { category: 0, page: 0 },
    Location: { category: 0, page: 0 },
};
