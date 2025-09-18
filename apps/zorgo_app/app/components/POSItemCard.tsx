import { BaseItem } from "../interfaces";
import { TouchableOpacity, View, Text } from "react-native";
import { Ionicons } from "@expo/vector-icons";

const POSItemCard = ({
  item,
  onPress,
}: {
  item: BaseItem;
  onPress: () => void;
}) => {
  const placeholderIconName = "fast-food-outline";
  
  // For BaseItem, we'll show "From $X.XX" or just the name without price since price varies by variant
  // The parent component should handle price display logic based on variants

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
        {/* BaseItem doesn't have a single price - price varies by variant */}
        {/* Parent component should handle price display based on variants */}
      </View>
    </TouchableOpacity>
  );
};

export default POSItemCard;