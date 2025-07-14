// src/components/ItemCustomizationModal.tsx
import React from "react";
import { View, Modal } from "react-native";
import { useAppDispatch, useAppSelector } from "../redux/store";
import {
  clearItemCustomization,
  saveItemToCart,
} from "../redux/slices/salesSlice";
import type { CartItemData } from "../interfaces";
import RuleBasedItemBuilder from "./RuleBasedItemBuilder";

interface ItemCustomizationModalProps {
  visible: boolean;
  onClose: () => void;
}

export default function ItemCustomizationModal({
  visible,
  onClose,
}: ItemCustomizationModalProps) {
  const dispatch = useAppDispatch();

  const { itemCustomization } = useAppSelector((state) => state.sales);
  const cartItemToEdit = useAppSelector((state) => {
    if (itemCustomization?.mode === "edit" && itemCustomization.editingItemId) {
      return state.sales.workingOrder.items.find(
        (item) => item.stagingOrderItemId === itemCustomization.editingItemId
      );
    }
    return undefined;
  });

  const handleSaveItem = (cartItem: CartItemData) => {
    dispatch(saveItemToCart(cartItem));
    onClose(); // onClose is now responsible for clearing customization state via its implementation
  };

  const handleClose = () => {
    dispatch(clearItemCustomization());
    onClose();
  };

  if (!itemCustomization || !itemCustomization.menuItem) {
    return null;
  }

  return (
    <Modal
      visible={visible}
      animationType="none"
      transparent={true}
      onRequestClose={handleClose}
    >
      <View className="w-screen h-screen bg-black/50 justify-center items-center">
        <View className="bg-white rounded-xl m-4 flex-1 max-h-[95%] w-[95%] max-w-4xl">
          <RuleBasedItemBuilder
            menuItem={itemCustomization.menuItem}
            mode={itemCustomization.mode}
            existingCartItem={cartItemToEdit}
            onItemBuilt={handleSaveItem}
            onCancel={handleClose}
          />
        </View>
      </View>
    </Modal>
  );
}
