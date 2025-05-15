import { View, TouchableOpacity } from "react-native";
import { ChevronDown, ChevronRight } from "lucide-react-native";
import { Text } from "react-native";

interface MenuCategoryProps {
  name: string;
  isExpanded: boolean;
  onToggle: () => void;
  isAddCategory: boolean;
}

export function MenuCategory({
  name,
  isExpanded,
  onToggle,
  isAddCategory,
}: MenuCategoryProps) {
  return (
    <TouchableOpacity
      onPress={onToggle}
      className={`
          p-4 rounded-lg shadow-md
        ${isExpanded ? "bg-purple-600 text-white" : ""}
      `}
      activeOpacity={0.7}
    >
      <View className="flex-row items-center justify-between">
        <View className="rounded-lg p-2 w-48">
          {isExpanded ? (
            <Text className="text-lg font-bold color-white"> {name} </Text>
          ) : (
            <Text className="text-lg font-bold"> {name} </Text>
          )}
        </View>
        {isAddCategory ? null : isExpanded ? (
          <ChevronDown size={20} color="white" />
        ) : (
          <ChevronRight size={20} color="black" />
        )}
        {}
      </View>
    </TouchableOpacity>
  );
}
