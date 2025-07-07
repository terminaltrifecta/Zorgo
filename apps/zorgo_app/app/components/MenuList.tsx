// MenuList.tsx

import React, { useState, useEffect } from "react";
import { View, TouchableOpacity, Text, ActivityIndicator } from "react-native";
import { Plus, ChefHat, Utensils } from "lucide-react-native";
import { MenuCategory } from "./MenuCategory";
import { MenuItemCard } from "./MenuItemCard";
import { useAppSelector } from "../redux/store";
import { EditModal } from "./MenuModal";
import { MenuItemData, Modification } from "../interfaces";
import { useAppDispatch } from "../redux/store";
import { fetchMenuItems, fetchCategories } from "../redux/slices/restaurantSlice";

interface MenuListProps {
  isModifications: boolean;
}

export function MenuList({ isModifications }: MenuListProps) {
  const [expandedCategory, setExpandedCategory] = useState("");
  const reduxCategories = useAppSelector((s) => s.restaurant.Categories);
  const reduxItems = useAppSelector((s) => s.restaurant.MenuItems);
  const reduxMods = useAppSelector((s) => s.restaurant.Modifications);
  const hasMenuItems = useAppSelector((s) => s.restaurant.hasMenuItems);
  const isLoadingMenu = useAppSelector((s) => s.restaurant.isLoadingMenu);
  const selectedLocation = useAppSelector((s) => s.restaurant.SelectedLocation);

  // controls edit/add modal
  const [modalOpened, setModalOpened] = useState(false);
  const [newItemType, setNewItemType] = useState<
    "item" | "modification" | "category"
  >("item");
  const [editData, setEditData] = useState<MenuItemData | MenuItemData>();
  const dispatch = useAppDispatch();

  useEffect(() => {
    if (selectedLocation?.franchise_id) {
      dispatch(fetchMenuItems());
      dispatch(fetchCategories());
    }
  }, [dispatch, selectedLocation?.franchise_id]);

  // common function to open modal in "edit" mode
  function openEditModal(type: "item" | "modification", data: any) {
    setNewItemType(type);
    setEditData(data);
    setModalOpened(true);
  }

  // example delete handler
  function handleDelete(type: "item" | "modification", id: number) {
    console.log(`delete ${type} #${id}`);
  }

  // Loading state
  if (isLoadingMenu) {
    return (
      <View className="flex-1 justify-center items-center py-12">
        <ActivityIndicator size="large" color="#6b21a8" />
        <Text className="text-gray-500 mt-4">Loading menu...</Text>
      </View>
    );
  }

  // Onboarding state - when no menu items exist
  if (!hasMenuItems) {
    return (
      <View className="flex-1 justify-center items-center p-8">
        <EditModal
          isVisible={modalOpened}
          onClose={() => setModalOpened(false)}
          mode={newItemType}
          categories={reduxCategories}
          franchiseId={selectedLocation?.franchise_id || 1}
          locationId={selectedLocation?.location_id || 1}
          initialData={editData}
          onSave={() => setModalOpened(false)}
        />
        
        <View className="items-center mb-8">
          <ChefHat size={64} color="#6b21a8" />
          <Text className="text-2xl font-bold text-gray-800 mt-4 text-center">
            Welcome to Your Menu
          </Text>
          <Text className="text-gray-600 mt-2 text-center leading-6">
            Get started by creating your first menu category and items. 
            Build your complete restaurant menu here.
          </Text>
        </View>

        <View className="w-full max-w-sm space-y-4">
          <TouchableOpacity
            className="bg-purple-600 py-4 px-6 rounded-lg flex-row items-center justify-center"
            onPress={() => {
              setNewItemType("category");
              setEditData(undefined);
              setModalOpened(true);
            }}
          >
            <Plus size={20} color="white" />
            <Text className="text-white font-semibold ml-2">
              Create First Category
            </Text>
          </TouchableOpacity>

          {reduxCategories.length > 0 && (
            <TouchableOpacity
              className="bg-white border-2 border-purple-600 py-4 px-6 rounded-lg flex-row items-center justify-center"
              onPress={() => {
                setNewItemType("item");
                setEditData(undefined);
                setModalOpened(true);
              }}
            >
              <Utensils size={20} color="#6b21a8" />
              <Text className="text-purple-600 font-semibold ml-2">
                Add First Menu Item
              </Text>
            </TouchableOpacity>
          )}
        </View>

        <View className="mt-8 bg-gray-50 p-4 rounded-lg">
          <Text className="text-sm text-gray-600 text-center">
            💡 Tip: Start with categories like "Appetizers", "Main Dishes", or "Beverages"
          </Text>
        </View>
      </View>
    );
  }

  // Regular menu display when items exist
  return (
    <View className="flex flex-col gap-4 p-4">
      <EditModal
        isVisible={modalOpened}
        onClose={() => setModalOpened(false)}
        mode={newItemType}
        categories={reduxCategories}
        franchiseId={selectedLocation?.franchise_id || 1}
        locationId={selectedLocation?.location_id || 1}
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
                  (mod: Modification) => mod.category_id === cat.category_id
                )
                .map((mod: Modification) => {
                  return (
                    <MenuItemCard
                      key={mod.modification_id}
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
                  (item: MenuItemData) => item.category_id === cat.category_id
                )
                .map((item: MenuItemData) => {
                  return (
                    <MenuItemCard
                      key={item.item_id}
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
