// MenuItemCard.tsx

import { View, TouchableOpacity, Switch } from "react-native";
import { Pencil, Trash2 } from "lucide-react-native";
import { MenuItemData, Modification } from "../interfaces";
import { useState } from "react";
import { Toggle } from "@/components/ui/toggle";
import { updateMenuItem } from "../redux/slices/restaurantSlice";
import { useAppDispatch } from "../redux/hooks";
import { Text } from "react-native";

interface MenuItemCardProps {
  item?: MenuItemData;
  modification?: Modification;
  onEdit?: () => void;
  onDelete?: () => void;
}

export function MenuItemCard({
  item,
  modification,
  onEdit,
  onDelete,
}: MenuItemCardProps) {
  const name = item?.name || modification?.modification;
  const price = item?.price || modification?.price! / 100;

  const [enabled, setEnabled] = useState(item?.item_status_id == 1 || false);

  const dispatch = useAppDispatch();

  function onToggleSwitch(value: boolean) {
    if (item) {
      //changes local state
      setEnabled(value);

      //modifies redux state
      const status = value == true ? 1 : 2;
      const desiredItem: MenuItemData = { ...item, item_status_id: status };
      dispatch(updateMenuItem({ id: item.item_id!, changes: desiredItem }));
    }
  }

  return (
    <View className="bg-white rounded-lg overflow-hidden shadow-md ml-4">
      <View className="flex-row items-center justify-between p-4">
        <View className="">
          <Text className="text-gray-800">{name}</Text>
        </View>
        <View className="flex-row items-center gap-2">
          <Text>${price.toFixed(2)}</Text>
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={onEdit} // ← call the parent callback
          >
            <Pencil size={18} color="black" />
          </TouchableOpacity>
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={onDelete} // ← call the parent callback
          >
            <Trash2 size={18} color="#ef4444" />
          </TouchableOpacity>
          {item && (
            <Toggle
              onValueChange={(e) => {
                onToggleSwitch(e.valueOf());
              }}
              value={enabled}
            />
          )}
        </View>
      </View>
    </View>
  );
}
