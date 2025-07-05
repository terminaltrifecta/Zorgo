import { MenuItemData } from "../interfaces";
import { TouchableOpacity, View, Text } from "react-native";
import { Ionicons } from "@expo/vector-icons";

const POSItemCard = ({
  item,
  onPress,
}: {
  item: MenuItemData;
  onPress: () => void;
}) => {
  const placeholderIconName = "fast-food-outline";
  
  // Get the primary variant (first one) for display price
  const primaryVariant = item.variants[0];
  const displayPrice = primaryVariant?.price || 0;

  return (
    <TouchableOpacity
      className="bg-white rounded-xl shadow-md mr-4 w-40 h-44 active:bg-purple-50 border border-purple-100"
      onPress={onPress}
    >
      <View
        className="h-24 bg-purple-100 flex items-center justify-center rounded-t-xl"
      >
        <Ionicons name={placeholderIconName} size={40} className="text-purple-400" />
      </View>

      <View className="p-3 flex-1 flex flex-col justify-between">
        <Text
          className="font-bold text-xs text-gray-800 leading-tight"
          numberOfLines={2}
          ellipsizeMode="tail"
        >
          {item.name}
        </Text>
        <Text className="text-purple-600 font-extrabold text-base mt-1 self-end">
          ${displayPrice.toFixed(2)}
        </Text>
      </View>
    </TouchableOpacity>
  );
};

export default POSItemCard;