import type { ComponentType } from "react";
import { Pressable, View } from "react-native";
import type { LucideIcon } from "lucide-react-native";
import { MenuIcon } from "lucide-react-native";

interface NavbarPage {
    name: string;
    icon: LucideIcon;
    page: ComponentType;
}

interface NavbarProps {
    pagesInCategory: NavbarPage[];
    currentPage: number;
    setCurrentPage: (page: number) => void;
}
export default function Navbar({
    pagesInCategory,
    currentPage,
    setCurrentPage,
}: NavbarProps) {
    // first 3 pages in category
    const firstThreePages = [];
    for (let i = 0; i < Math.min(pagesInCategory.length, 3); i++) {
        firstThreePages.push(pagesInCategory[i]);
    }

    return (
        <View className="flex-row justify-between items-center bg-primaryBg p-4 border-2 border-white rounded-full">
            {firstThreePages.map((page, index) => {
                const Icon = page.icon;
                const isActive = index === currentPage;

                return (
                    <Pressable
                        key={page.name}
                        accessibilityLabel={page.name}
                        onPress={() => setCurrentPage(index)}
                        className="p-2 rounded-[100px] bg-lighterBg"
                    >
                        <Icon size={30} color="white" />
                    </Pressable>
                );
            })}
            <Pressable
                accessibilityLabel={"Menu"}
                onPress={() => {}}
                className="p-2 rounded-[100px] bg-lighterBg"
            >
                <MenuIcon size={30} color="white" />
            </Pressable>
        </View>
    );
}
