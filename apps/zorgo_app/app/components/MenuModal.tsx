"use client";

import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from "react-native";
import { X, DollarSign, Tag, Store, Menu, Info } from "lucide-react-native";
import { Picker } from "@react-native-picker/picker";
import { supabase } from "../supabase/supabase";
import type { MenuItemData, Modification, CategoryData } from "../interfaces";
import { useDispatch } from "react-redux";
import {
  createMenuItem,
  updateMenuItem,
  createModification,
  createCategory,
  updateModification,
} from "../redux/slices/restaurantSlice";
type EditMode = "item" | "modification" | "category";
import { useAppDispatch } from "../redux/store";
import StyledModal from "./Modal";
import { capitalizeWords } from "../utils/utils";

interface EditModalProps {
  isVisible: boolean;
  onClose: () => void;
  mode: EditMode;
  initialData?: MenuItemData | Modification | CategoryData;
  categories: CategoryData[];
  franchiseId: number;
  locationId?: number;
  itemId?: number;
  onSave: (data: MenuItemData | Modification | CategoryData) => void;
}

export function EditModal({
  isVisible,
  onClose,
  mode,
  initialData,
  categories,
  franchiseId,
  locationId,
  itemId,
  onSave,
}: EditModalProps) {
  // State for menu item
  const [itemName, setItemName] = useState("");
  const [itemPrice, setItemPrice] = useState("");
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [ingredients, setIngredients] = useState("");
  const [statusId, setStatusId] = useState<number>(1); // Default active status
  const [images, setImages] = useState<string[]>([]);

  // State for modification
  const [modificationName, setModificationName] = useState("");
  const [modificationPrice, setModificationPrice] = useState("");

  // State for category
  const [categoryName, setCategoryName] = useState("");
  const [showAddCategory, setShowAddCategory] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dispatch = useAppDispatch();

  // Initialize form with data if editing
  useEffect(() => {
    if (!initialData) return;

    if (mode === "item") {
      const itemData = initialData as MenuItemData;
      setItemName(itemData.name || "");
      setItemPrice(itemData.price?.toString() || "");
      setCategoryId(itemData.category_id || null);
      setIngredients(itemData.ingredients || "");
      setStatusId(itemData.item_status_id || 1);
      setImages(itemData.image || []);
    } else if (mode === "modification") {
      const modData = initialData as Modification;
      setModificationName(modData.modification || "");
      setModificationPrice(modData.price?.toString() || "");
      setCategoryId(modData.category_id || null);
    } else if (mode === "category") {
      const catData = initialData as CategoryData;
      setCategoryName(catData.name || "");
    }
  }, [initialData, mode]);

  const resetForm = () => {
    setItemName("");
    setItemPrice("");
    setCategoryId(null);
    setIngredients("");
    setStatusId(1);
    setImages([]);
    setModificationName("");
    setModificationPrice("");
    setCategoryName("");
    setShowAddCategory(false);
    setError(null);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const validateForm = (): boolean => {
    if (mode === "item") {
      if (!itemName.trim()) {
        setError("Item name is required");
        return false;
      }
      if (!itemPrice || isNaN(Number(itemPrice)) || Number(itemPrice) < 0) {
        setError("Valid price is required");
        return false;
      }
      if (!categoryId && !showAddCategory) {
        setError("Category is required");
        return false;
      }
      if (showAddCategory && !categoryName.trim()) {
        setError("New category name is required");
        return false;
      }
    } else if (mode === "modification") {
      if (!modificationName.trim()) {
        setError("Modification name is required");
        return false;
      }
      if (
        !modificationPrice ||
        isNaN(Number(modificationPrice)) ||
        Number(modificationPrice) < 0
      ) {
        setError("Valid price is required");
        return false;
      }
      if (!categoryId && !showAddCategory) {
        setError("Category is required");
        return false;
      }
      if (showAddCategory && !categoryName.trim()) {
        setError("New category name is required");
        return false;
      }
    } else if (mode === "category") {
      if (!categoryName.trim()) {
        setError("Category name is required");
        return false;
      }
    }
    return true;
  };

  const addNewCategory = async (): Promise<null> => {
    try {
      const newCategory: CategoryData = {
        name: categoryName.trim(),
      };
      createCategory(newCategory);
      return null;
    } catch (err) {
      return null;
    }
  };

  const handleSave = async () => {
    if (!validateForm()) return;

    setIsLoading(true);
    setError(null);

    try {
      setIsLoading(true);
      setError(null);

      let finalCategoryId = categoryId;
      if (
        (mode === "item" || mode === "modification") &&
        showAddCategory &&
        categoryName.trim()
      ) {
        const createdCat = await dispatch(
          createCategory({ name: categoryName.trim() })
        ).unwrap();
        finalCategoryId = createdCat.category_id!;
      }

      if (mode === "item") {
        const itemData: MenuItemData = {
          franchise_id: franchiseId,
          name: itemName.trim(),
          price: Number(itemPrice),
          category_id: finalCategoryId!,
          ingredients: ingredients || null,
          item_status_id: statusId,
          ...(initialData && {
            item_id: (initialData as MenuItemData).item_id,
          }),
        };

        const savedItem = initialData
          ? await dispatch(
              updateMenuItem({
                id: itemData.item_id!,
                changes: itemData,
              })
            ).unwrap()
          : await dispatch(createMenuItem(itemData)).unwrap();

        onSave(savedItem);
      } else if (mode === "modification") {
        const modData: Modification = {
          modification_id: (initialData as Modification).modification_id,
          modification: modificationName.trim(),
          category_id: finalCategoryId!,
          price: Number(modificationPrice),
          ...(initialData && {
            modification_id: (initialData as Modification).modification_id,
          }),
        };

        const savedMod = initialData
          ? await dispatch(
              updateModification({
                id: modData.modification_id!,
                changes: modData,
              })
            ).unwrap()
          : await dispatch(createModification(modData)).unwrap();

        onSave(savedMod as Modification);
      } else if (mode === "category") {
        const catData: CategoryData = { name: categoryName.trim(), category_id: undefined };

        const savedCat = await dispatch(createCategory(catData)).unwrap();
        onSave(savedCat);
      }

      handleClose();
    } catch (err: any) {
      console.error("Error saving data:", err);
      setError(err.message || "Failed to save. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  // Helper function to get the name field label based on mode
  const getNameFieldLabel = () => {
    switch (mode) {
      case "item":
        return "Item Name";
      case "modification":
        return "Modification Name";
      case "category":
        return "Category Name";
      default:
        return "";
    }
  };

  // Helper function to get the name field value based on mode
  const getNameFieldValue = () => {
    switch (mode) {
      case "item":
        return itemName;
      case "modification":
        return modificationName;
      case "category":
        return categoryName;
      default:
        return "";
    }
  };

  // Helper function to get the name field setter based on mode
  const getNameFieldSetter = (value: string) => {
    switch (mode) {
      case "item":
        return setItemName(value);
      case "modification":
        return setModificationName(value);
      case "category":
        return setCategoryName(value);
      default:
        return;
    }
  };

  // Helper function to get the name field placeholder based on mode
  function getNameFieldPlaceholder() {
    switch (mode) {
      case "item":
        return "Enter item name";
      case "modification":
        return "Enter modification name";
      case "category":
        return "Enter category name";
      default:
        return "";
    }
  }

  const name = getNameFieldPlaceholder();

  return (
    <StyledModal
      isVisible={isVisible}
      header={capitalizeWords(name)}
      onClose={handleClose}
    >
      <View className="p-4 grid gap-2 w-96">
        {error && (
          <View className="  p-3 bg-red-50 rounded-lg border border-red-200">
            <View className="text-red-600">{error}</View>
          </View>
        )}

        {/* Name Field - Common for all modes */}
        <View className="">
          <View className="">{getNameFieldLabel()}</View>
          <View className="pl-2 flex-row items-center border border-gray-300 rounded-lg gap-2 bg-white">
            <Menu size={18} className="text-purple-500" />
            <TextInput
              className="p-2"
              placeholder={getNameFieldPlaceholder()}
              value={getNameFieldValue()}
              onChangeText={(value) => getNameFieldSetter(value)}
            />
          </View>
        </View>

        {/* Price Field - Only for item and modification */}
        {mode !== "category" && (
          <View className=" ">
            <View className="">
              {mode === "modification" && "Price in cents"}
              {mode === "item" && "Price"}
            </View>
            <View className="pl-2 flex-row items-center border border-gray-300 rounded-lg gap-2 bg-white">
              <DollarSign size={18} className="text-purple-500" />
              <TextInput
                className="p-2"
                placeholder="0.00"
                keyboardType="decimal-pad"
                value={mode === "item" ? itemPrice : modificationPrice}
                onChangeText={
                  mode === "item" ? setItemPrice : setModificationPrice
                }
              />
            </View>
          </View>
        )}

        {/* Category Selection - Only for item and modification */}
        {mode !== "category" && (
          <View className=" ">
            <View className="">Category</View>
            <View className="pl-2 flex-row items-center border border-gray-300 rounded-lg gap-2 bg-white">
              <Tag size={18} className="text-purple-500" />
              <Picker
                selectedValue={categoryId}
                onValueChange={(itemValue: any) => setCategoryId(itemValue)}
                className="flex-1 p-2 bg-white"
              >
                <Picker.Item label="Select a category" value={null} />
                {categories.map((category) => (
                  <Picker.Item
                    key={category.category_id}
                    label={category.name}
                    value={category.category_id}
                  />
                ))}
              </Picker>
            </View>
          </View>
        )}

        {/* Item-specific fields */}
        {mode === "item" && (
          <>
            <View className=" ">
              <View className="">Ingredients (Optional)</View>
              <View className="pl-2 flex-row items-center border border-gray-300 rounded-lg gap-2 bg-white">
                <TextInput
                  className="p-2"
                  placeholder="Enter ingredients"
                  value={ingredients}
                  onChangeText={setIngredients}
                  multiline
                  numberOfLines={3}
                  textAlignVertical="top"
                />
              </View>
            </View>

            <View className=" ">
              <View className="">Status</View>
              <View className="pl-2 flex-row items-center border border-gray-300 rounded-lg gap-2 bg-white">
                <Info size={18} className="text-purple-500" />
                <Picker
                  selectedValue={statusId}
                  onValueChange={(itemValue: any) => setStatusId(itemValue)}
                  className="flex-1 p-2 bg-white"
                >
                  <Picker.Item label="Active" value={1} />
                  <Picker.Item label="Inactive" value={2} />
                </Picker>
              </View>
            </View>
          </>
        )}

        {/* Modification-specific fields */}
        {mode === "modification" && locationId && <View className=" "></View>}

        {/* Save Button */}
        <TouchableOpacity
          onPress={handleSave}
          disabled={isLoading}
          className={`mt-4 p-4 rounded-lg ${isLoading ? "bg-purple-300" : "bg-purple-700"} shadow-md`}
          style={{
            shadowColor: "#6b21a8",
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.2,
            shadowRadius: 3,
            elevation: 3,
          }}
        >
          <View className="flex-row items-center justify-center">
            {isLoading ? (
              <ActivityIndicator color="white" size="small" />
            ) : (
              <Text className="text-white font-bold text-center">
                {initialData ? "Update" : "Save"}{" "}
                {mode === "item"
                  ? "Item"
                  : mode === "modification"
                    ? "Modification"
                    : "Category"}
              </Text>
            )}
          </View>
        </TouchableOpacity>
      </View>
    </StyledModal>
  );
}
