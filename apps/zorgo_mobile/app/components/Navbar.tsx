import type { ComponentType } from "react";
import { Pressable, View } from "react-native";
import type { LucideIcon } from "lucide-react-native";
import { ChevronUpIcon } from "lucide-react-native";

interface NavbarPage {
    name: string;
    icon: LucideIcon;
    page: ComponentType;
}

interface NavbarProps {
    pagesInCategory: NavbarPage[];
    currentPage: number;
    setCurrentPage: (page: number) => void;
    onMenuPress: () => void;
}
export default function Navbar({
    pagesInCategory,
    currentPage,
    setCurrentPage,
    onMenuPress,
}: NavbarProps) {
    // first 4 pages in category
    const firstFourPages = [];
    for (let i = 0; i < Math.min(pagesInCategory.length, 4); i++) {
        firstFourPages.push(pagesInCategory[i]);
    }

    return (
        <View className="flex-row justify-between items-center bg-darkerBg p-2 rounded-full border-2 border-white/10">
            {firstFourPages.map((page, index) => {
                const Icon = page.icon;
                const isActive = index === currentPage;

                return (
                    <Pressable
                        key={page.name}
                        accessibilityLabel={page.name}
                        onPress={() => setCurrentPage(index)}
                        className={`p-3 rounded-[100px] ${isActive ? "bg-white/5" : "opacity-50"}`}
                    >
                        <Icon size={30} color="white" />
                    </Pressable>
                );
            })}
            <Pressable
                accessibilityLabel="Open menu"
                onPress={onMenuPress}
                className="p-3 rounded-[100px] opacity-50"
            >
                <ChevronUpIcon size={30} color="white" />
            </Pressable>
        </View>
    );
}
