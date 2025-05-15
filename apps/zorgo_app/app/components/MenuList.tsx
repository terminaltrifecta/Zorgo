// MenuList.tsx

import { useState, useEffect } from "react";
import { View, TouchableOpacity, Text } from "react-native";
import { Plus } from "lucide-react-native";
import { MenuCategory } from "./MenuCategory";
import { MenuItemCard } from "./MenuItemCard";
import { useAppSelector } from "../redux/store";
import { EditModal } from "./MenuModal";
import { MenuItemData, Modification } from "../interfaces";
import { useAppDispatch } from "../redux/store";
import { fetchMenuItems } from "../redux/slices/restaurantSlice";

interface MenuListProps {
  isModifications: boolean;
}

export function MenuList({ isModifications }: MenuListProps) {
  const [expandedCategory, setExpandedCategory] = useState("");
  const reduxCategories = useAppSelector((s) => s.restaurant.Categories);
  const reduxItems = useAppSelector((s) => s.restaurant.MenuItems);
  const reduxMods = useAppSelector((s) => s.restaurant.Modifications);

  // controls edit/add modal
  const [modalOpened, setModalOpened] = useState(false);
  const [newItemType, setNewItemType] = useState<
    "item" | "modification" | "category"
  >("item");
  const [editData, setEditData] = useState<MenuItemData | MenuItemData>();
  const dispatch = useAppDispatch();

  useEffect(() => {
    dispatch(fetchMenuItems());
  }, [dispatch]);

  // common function to open modal in “edit” mode
  function openEditModal(type: "item" | "modification", data: any) {
    setNewItemType(type);
    setEditData(data);
    setModalOpened(true);
  }

  // example delete handler
  function handleDelete(type: "item" | "modification", id: number) {
    console.log(`delete ${type} #${id}`);
  }

  return (
    <View className="flex flex-col gap-4 p-4">
      <EditModal
        isVisible={modalOpened}
        onClose={() => setModalOpened(false)}
        mode={newItemType}
        categories={reduxCategories}
        franchiseId={1}
        locationId={1}
        initialData={editData}
        onSave={() => setModalOpened(false)}
      />

      {reduxCategories.map((cat) => (
        <View key={cat.category_id}>
          <MenuCategory
            name={cat.name}
            isExpanded={expandedCategory === cat.name}
            onToggle={() =>
              setExpandedCategory(expandedCategory === cat.name ? "" : cat.name)
            }
            isAddCategory={false}
          />

          {expandedCategory === cat.name && isModifications && (
            <View className="flex flex-col gap-4 py-4">
              <Text></Text>
              {reduxMods
                .filter(
                  (mod: Modification) => mod.category_id === cat.category_id,
                )
                .map((mod: Modification) => {
                  return (
                    <MenuItemCard
                      modification={mod}
                      onEdit={() => openEditModal("modification", mod)}
                      onDelete={() =>
                        handleDelete("modification", mod.modification_id)
                      }
                    />
                  );
                })}
            </View>
          )}

          {/* for the expanded category if its items */}
          {expandedCategory === cat.name && !isModifications && (
            <View className="flex flex-col gap-4 py-4">
              {reduxItems
                .filter(
                  (item: MenuItemData) => item.category_id === cat.category_id,
                )
                .map((item: MenuItemData) => {
                  return (
                    <MenuItemCard
                      item={item}
                      onEdit={() => openEditModal("item", item)}
                      onDelete={() => handleDelete("item", item.item_id!)}
                    />
                  );
                })}
            </View>
          )}

          {expandedCategory === cat.name && (
            <TouchableOpacity
              className="flex-row items-center justify-center py-4 mx-4 my-2"
              activeOpacity={0.7}
              onPress={() => {
                setNewItemType(isModifications ? "modification" : "item");
                setEditData(undefined);
                setModalOpened(true);
              }}
            >
              <Plus size={18} color="#6b21a8" />
              <Text className="ml-2 text-purple-800 font-medium">
                {isModifications ? "Add new modification" : "Add new menu item"}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      ))}

      <MenuCategory
        name="Add New Category"
        isExpanded={false}
        isAddCategory={true}
        onToggle={() => {
          setNewItemType("category");
          setEditData(undefined);
          setModalOpened(true);
        }}
      />
    </View>
  );
}
