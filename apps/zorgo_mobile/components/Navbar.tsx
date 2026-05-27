import { View, Text, Pressable } from "react-native";

import { ChevronLeft, UserCircle } from "lucide-react-native";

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
        <View className="flex-row items-center justify-between p-4 px-6 bg-primaryBg border-faintWhite border-t-[1px]">
            {/* Left side of navbar */}
            <Pressable onPress={onBackPress}>
                <ChevronLeft
                    color="white"
                    strokeWidth={2}
                    width={30}
                    height={30}
                />
            </Pressable>
            <View className="flex-row items-center gap-2">
                {pages[currentPage].icon}
                <Text className="text-white text-2xl font-medium">
                    {pages[currentPage].name}
                </Text>
            </View>

            <View className="flex-row items-center opacity-0">
                <ChevronLeft
                    color="white"
                    strokeWidth={2}
                    width={30}
                    height={30}
                />
            </View>
        </View>
    );
}
