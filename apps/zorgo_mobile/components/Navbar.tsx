import { View, Text, Pressable } from "react-native";

import { ChevronLeft, UserCircle, Ellipsis } from "lucide-react-native";

interface NavbarProps {
    pages: any[];
    currentPage: number;
    setCurrentPage: (page: number) => void;
    onBackPress?: () => void;
}

export default function Navbar({
    pages,
    currentPage,
    setCurrentPage,
    onBackPress,
}: NavbarProps) {
    return (
        <View className="p-2 bg-darkerBg flex-row">
            <View className="flex-row bg-primaryBg/50 items-center justify-between w-full rounded-full border-2 border-white/10 p-2">
                {/* icons of first 4 pages */}
                {pages.slice(0, 4).map((page, index) => (
                    <Pressable
                        key={index}
                        onPress={() => setCurrentPage(index)}
                        className={`p-2 rounded-full ${currentPage === index ? "bg-lighterBg" : ""}`}
                    >
                        {page.icon}
                    </Pressable>
                ))}
                <Pressable onPress={onBackPress} className="p-2">
                    <Ellipsis
                        color="white"
                        strokeWidth={2}
                        width={30}
                        height={30}
                    />
                </Pressable>
            </View>
        </View>
    );
}
