import { MenuItemData } from "../interfaces";
import { TouchableOpacity, View, Text } from "react-native";

// Menu Item Card Component
const POSItemCard = ({
  item,
  onPress,
}: {
  item: MenuItemData;
  onPress: () => void;
}) => {
  return (
    <TouchableOpacity
      className="bg-white rounded-xl shadow-md mr-4 w-32 h-40 overflow-hidden"
      onPress={onPress}
    >
      <View className="h-20 bg-gray-200 flex items-center justify-center">
        <Text className="text-gray-500 text-xs">Image Placeholder</Text>
      </View>
      <View className="p-3">
        <Text className="font-bold text-sm">{item.name}</Text>
        <Text className="text-purple-600 font-bold mt-2">
          ${item.price.toFixed(2)}
        </Text>
      </View>
    </TouchableOpacity>
  );
};

export default POSItemCard;
