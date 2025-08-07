"use client";

import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Image,
  SafeAreaView,
  StatusBar,
  Alert,
  Pressable,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import Animated, { Layout, FadeIn, FadeOut } from "react-native-reanimated";

import ItemModal from "../components/ItemModal";
import ConfirmationModal from "../components/ConfirmationModal";
import NewCustomerModal from "../components/NewCustomerModal";
import { formatCurrency } from "../lib/utils/formatters";
import { validateCustomer } from "../lib/utils/validators";
import { supabase } from "../supabase/supabase";


import { useOrderStore } from "../store/useOrderStore";
import { useAppStore } from "../store/useAppStore";
import type { OrderItem } from "../interfaces";

const AnimatedTouchableOpacity =
  Animated.createAnimatedComponent(TouchableOpacity);

export default function CheckoutPage() {
  const router = useRouter();
  const {
    order,
    updateItem,
    removeItem,
    clearCart,
    getTotalPrice,
    getTotalItems,
    getTax,
    getFinalTotal,
    setOrderType,
  } = useOrderStore();

  const { rules: allRules, menuItems: allMenuItems } = useAppStore();
  const { items: cartItems, customer } = order;

  const [itemToEdit, setItemToEdit] = useState<OrderItem | null>(null);
  const [itemToDelete, setItemToDelete] = useState<string | null>(null);
  const [isEditingCustomer, setIsEditingCustomer] = useState(false);
  const [isUpdatingCustomer, setIsUpdatingCustomer] = useState(false);

  const handleQuantityChange = (item: OrderItem, delta: number) => {
    const newQuantity = item.quantity + delta;
    if (newQuantity <= 0) {
      setItemToDelete(item.cart_item_id);
    } else {
      updateItem({ ...item, quantity: newQuantity });
    }
  };

  const handleEditItem = (item: OrderItem) => {
    console.log(
      "[CHECKOUT] handleEditItem called with:",
      JSON.stringify(item, null, 2)
    );
    console.log(
      "[CHECKOUT] item.itemId specifically:",
      item.item_id,
      "type:",
      typeof item.item_id
    );
    console.log("[CHECKOUT] All fields on item:", Object.keys(item));
    setItemToEdit(item);
  };

  const confirmDelete = () => {
    if (itemToDelete) {
      removeItem(itemToDelete);
      setItemToDelete(null);
    }
  };

  const handleCloseModal = () => {
    setItemToEdit(null);
  };

  const handleUpdateItem = (updatedItem: OrderItem) => {
    updateItem(updatedItem);
    setItemToEdit(null);
  };


  const getItemPriceBreakdown = (item: OrderItem) => {
    const basePrice = item.price || 0;
    let upchargeTotal = 0;


    if (item.components) {
      upchargeTotal = item.components.reduce((sum, component) => {
        return (
          sum +
          (component.price_per_serving / 100) * component.servings_per_item
        );
      }, 0);
    }

    return {
      basePrice,
      upchargeTotal,
      totalPerItem: basePrice + upchargeTotal,
      totalForQuantity: (basePrice + upchargeTotal) * item.quantity,
    };
  };

  const isCustomerInfoValid =
    customer && customer.customer_id && customer.customer_id > 0;
  const totalItems = getTotalItems();

  return (
    <>
      <SafeAreaView className="flex-1 bg-gray-50">
        <StatusBar barStyle="dark-content" />
        <View className="p-6 bg-white border-b border-gray-200 flex-row items-center justify-between">
          <TouchableOpacity onPress={() => router.back()} className="p-2">
            <Ionicons name="arrow-back" size={28} color="#1F2937" />
          </TouchableOpacity>
          <Text className="text-4xl font-black text-purple-600">Zorgo</Text>
          <View className="w-10" />
        </View>

        <ScrollView
          className="flex-1"
          contentContainerStyle={{ padding: 24, paddingBottom: 120 }}
        >
          {totalItems === 0 ? (

            <View className="flex-1 items-center justify-center py-16">
              <Ionicons name="cart-outline" size={80} color="#9CA3AF" />
              <Text className="text-xl font-bold text-gray-600 mt-4 mb-2">
                Your cart is empty
              </Text>
              <TouchableOpacity
                onPress={() => router.back()}
                className="bg-purple-600 px-6 py-3 rounded-lg shadow-lg mt-4"
              >
                <Text className="text-white text-base font-semibold">
                  Return to Menu
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View>
              {cartItems.map((item) => {
                const priceBreakdown = getItemPriceBreakdown(item);

                return (
                  <View
                    key={item.cart_item_id}
                    className="bg-white rounded-2xl shadow-sm p-4 mb-4 border border-gray-100"
                  >
                    <View className="flex-row items-center justify-between">
                      <View className="flex-row flex-1 items-center">
                        <View className="w-20 h-20 rounded-xl mr-6 bg-gray-50">
                          <LinearGradient
                            colors={["#F3F4F6", "#E5E7EB", "#D1D5DB"]}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 1 }}
                            style={{ width: 80, height: 80, borderRadius: 12, justifyContent: 'center', alignItems: 'center' }}
                          >
                            <Ionicons name="camera" size={20} color="#9CA3AF" />
                            <Image
                              source={{
                                uri: `https://via.placeholder.com/300x300.png?text=${encodeURIComponent(
                                  item.name || "Item"
                                )}`,
                              }}
                              style={{
                                position: 'absolute',
                                left: 0,
                                top: 0,
                                width: 80,
                                height: 80,
                                borderRadius: 12,
                                opacity: 0.9
                              }}
                              resizeMode="cover"
                              onError={() => {

                              }}
                            />
                          </LinearGradient>
                        </View>
                        <View className="flex-1">
                          <Text className="text-lg font-bold text-gray-800 mb-1">
                            {item.name || "Item Name Missing"}
                          </Text>
                          <Text className="text-base font-semibold text-purple-600 mb-2">
                            {formatCurrency(priceBreakdown.basePrice)}
                          </Text>

                          {/* Components/Rules Selected */}
                          {item.components && item.components.length > 0 && (
                            <View className="mb-2">
                              {item.components.map((comp, index) => (
                                <View
                                  key={`${comp.component_id}-${index}`}
                                  className="flex-row items-center"
                                >
                                  <Text className="text-sm text-gray-500">
                                    -{" "}
                                    {comp.name ||
                                      `Component ${comp.component_id}`}
                                  </Text>
                                  {comp.price_per_serving > 0 && (
                                    <Text className="text-sm text-purple-600 font-medium ml-1">
                                      (+
                                      {formatCurrency(
                                        (comp.price_per_serving / 100) *
                                          comp.servings_per_item
                                      )}
                                      )
                                    </Text>
                                  )}
                                </View>
                              ))}
                            </View>
                          )}

                          {/* Notes */}
                          {item.notes && (
                            <View className="mt-2">
                              <Text className="text-sm font-semibold text-gray-600">
                                Notes:
                              </Text>
                              <Text className="text-sm text-gray-500">
                                {item.notes}
                              </Text>
                            </View>
                          )}
                        </View>
                      </View>

                      {/* Action buttons on the right */}
                      <View className="flex-col items-end justify-start ml-4 space-y-6">
                        <View className="flex-row items-center gap-2">
                          <TouchableOpacity
                            onPress={() => handleQuantityChange(item, -1)}
                            className="w-8 h-8 bg-gray-100 rounded-full items-center justify-center"
                          >
                            <Text className="text-xl font-bold text-gray-600">
                              -
                            </Text>
                          </TouchableOpacity>
                          <Text className="text-lg font-bold text-gray-800 w-8 text-center">
                            {item.quantity}
                          </Text>
                          <TouchableOpacity
                            onPress={() => handleQuantityChange(item, 1)}
                            className="w-8 h-8 bg-gray-100 rounded-full items-center justify-center"
                          >
                            <Text className="text-xl font-bold text-gray-600">
                              +
                            </Text>
                          </TouchableOpacity>
                        </View>
                        <View className="flex-row space-x-4 mt-1">
                          <TouchableOpacity
                            onPress={() => handleEditItem(item)}
                            className="flex-row items-center space-x-1 p-2 bg-gray-100 rounded-lg"
                          >
                            <Ionicons name="pencil" size={16} color="#4B5563" />
                            <Text className="text-sm font-medium text-gray-600">
                              Modify
                            </Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() => setItemToDelete(item.cart_item_id)}
                            className="flex-row items-center space-x-1 p-2 bg-red-100 rounded-lg"
                          >
                            <Ionicons name="trash" size={16} color="#EF4444" />
                            <Text className="text-sm font-medium text-red-600">
                              Remove
                            </Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
          )}

          <View className="mt-8">
            <Text className="text-2xl font-bold text-gray-800 mb-4">
              Order Summary
            </Text>
            <View className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100 space-y-3">
              <View className="flex-row justify-between items-center">
                <Text className="text-lg text-gray-600">Subtotal</Text>
                <Text className="text-lg font-semibold text-gray-800">
                  {formatCurrency(getTotalPrice())}
                </Text>
              </View>
              <View className="flex-row justify-between items-center">
                <Text className="text-lg text-gray-600">Tax (6%)</Text>
                <Text className="text-lg font-semibold text-gray-800">
                  {formatCurrency(getTax())}
                </Text>
              </View>
              <View className="border-t border-gray-200 mt-3 pt-3 flex-row justify-between items-center">
                <Text className="text-xl font-bold text-gray-800">Total</Text>
                <Text className="text-2xl font-bold text-purple-600">
                  {formatCurrency(getFinalTotal())}
                </Text>
              </View>
            </View>
          </View>

          {/* Customer Information */}
          <View className="mt-8">
            <Text className="text-2xl font-bold text-gray-800 mb-4">
              Customer Information
            </Text>
            <View className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100">
              <View className="flex-row justify-between items-center relative">
                <View className="flex-1 pr-4">
                  <Text className="text-xl font-bold text-gray-800 mb-1">
                    {customer?.first_name ? `${customer.first_name} ${customer.last_name}` : 'Guest Customer'}
                  </Text>
                  {customer?.phone && (
                    <Text className="text-base text-gray-600 mb-1">
                      {customer.phone.replace(/(\d{3})(\d{3})(\d{4})/, '($1) $2-$3')}
                    </Text>
                  )}
                  {customer?.email && (
                    <Text className="text-base text-gray-600">
                      {customer.email}
                    </Text>
                  )}
                </View>
                <TouchableOpacity 
                  className="bg-purple-50 p-2 rounded-full"
                  onPress={() => setIsEditingCustomer(true)}
                >
                  <Ionicons name="pencil" size={20} color="#9333EA" />
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {/* Order Type Selection */}
          <View className="mt-8">
            <Text className="text-2xl font-bold text-gray-800 mb-4">
              Order Type
            </Text>
            <View className="flex-row gap-4">
              <TouchableOpacity
                onPress={() => {
                  console.log('[CHECKOUT] Pressed Dine In');
                  setOrderType(1);
                }}
                activeOpacity={0.7}
                className={`flex-1 p-6 rounded-2xl border-2 items-center ${
                  order.type_id === 1
                    ? "bg-purple-50 border-purple-600"
                    : "bg-white border-gray-200"
                }`}
              >
                <Ionicons
                  name="restaurant"
                  size={32}
                  color={order.type_id === 1 ? "#7C3AED" : "#6B7280"}
                />
                <Text
                  className={`text-lg font-semibold mt-2 ${
                    order.type_id === 1 ? "text-purple-600" : "text-gray-600"
                  }`}
                >
                  Dine In
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => {
                  console.log('[CHECKOUT] Pressed Carry Out');
                  setOrderType(2);
                }}
                activeOpacity={0.7}
                className={`flex-1 p-6 rounded-2xl border-2 items-center ${
                  order.type_id === 2
                    ? "bg-purple-50 border-purple-600"
                    : "bg-white border-gray-200"
                }`}
              >
                <Ionicons
                  name="bag"
                  size={32}
                  color={order.type_id === 2 ? "#7C3AED" : "#6B7280"}
                />
                <Text
                  className={`text-lg font-semibold mt-2 ${
                    order.type_id === 2 ? "text-purple-600" : "text-gray-600"
                  }`}
                >
                  Carry Out
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>

        <View className="absolute bottom-0 left-0 right-0 p-6 bg-white border-t border-gray-200">
          <TouchableOpacity
            className={`w-full rounded-2xl py-5 flex-row items-center justify-center shadow-lg ${
              totalItems === 0 || order.type_id === 0
                ? "bg-gray-300"
                : "bg-purple-600"
            }`}
            disabled={totalItems === 0 || order.type_id === 0}
            onPress={() => {
              if (totalItems === 0) return;

              if (order.type_id === 0) {
                Alert.alert(
                  "Order Type Required",
                  "Please select either Dine In or Carry Out to continue.",
                  [{ text: "OK" }]
                );
                return;
              }

              if (!isCustomerInfoValid) {
                Alert.alert(
                  "Guest Checkout",
                  "Add your phone number for a faster experience next time.",
                  [
                    {
                      text: "Add Info",
                      onPress: () => router.replace("/pages/phoneLookup"),
                    },
                    {
                      text: "Continue as Guest",
                      onPress: () => router.push("/pages/payment"),
                    },
                  ]
                );
              } else {
                router.push("/pages/payment");
              }
            }}
          >
            <Ionicons
              name="shield-checkmark-outline"
              size={24}
              color={
                totalItems === 0 || order.type_id === 0 ? "#6B7280" : "white"
              }
            />
            <Text
              className={`text-xl font-bold ml-3 ${
                totalItems === 0 || order.type_id === 0
                  ? "text-gray-600"
                  : "text-white"
              }`}
            >
              {totalItems === 0
                ? "Add items to continue"
                : order.type_id === 0
                  ? "Select order type to continue"
                  : isCustomerInfoValid
                    ? "Proceed to Payment"
                    : "Continue as Guest"}{" "}
              - {formatCurrency(getFinalTotal())}
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      <ItemModal
        visible={!!itemToEdit}
        onClose={handleCloseModal}
        menuItem={(() => {
          if (!itemToEdit) return undefined;

          console.log("[CHECKOUT] ===========================================");
          console.log("[CHECKOUT] DEBUGGING EDIT ITEM MODAL");
          console.log(
            "[CHECKOUT] Edit item:",
            JSON.stringify(itemToEdit, null, 2)
          );
          console.log(
            "[CHECKOUT] Edit item.itemId:",
            itemToEdit.item_id,
            "type:",
            typeof itemToEdit.item_id
          );


          const baseItem = allMenuItems.find((base) =>
            base.items?.some(
              (item) => Number(item.item_id) === Number(itemToEdit.item_id)
            )
          );

          console.log("[CHECKOUT] Found base item:", baseItem);

          if (!baseItem) {
            console.log(
              "[CHECKOUT] ERROR: Could not find base item for itemId:",
              itemToEdit.item_id
            );
            console.log(
              "[CHECKOUT] Available menu items:",
              allMenuItems.map((item) => ({
                base_item_id: item.base_item_id,
                name: item.name,
                items: item.items?.map((i) => ({
                  item_id: i.item_id,
                  name: i.name,
                })),
              }))
            );
            return undefined;
          }

          return baseItem;
        })()}
        mode="edit"
        existingItem={itemToEdit || undefined}
        onUpdateItem={handleUpdateItem}
      />

      <ConfirmationModal
        visible={!!itemToDelete}
        title="Remove Item"
        message="Are you sure you want to remove this item from your order?"
        confirmText="Remove"
        onConfirm={confirmDelete}
        onCancel={() => setItemToDelete(null)}
      />

      {/* Only render the edit modal when isEditingCustomer is true and we have customer data */}
      {isEditingCustomer && customer && (
        <NewCustomerModal
          visible={true}
          onClose={() => setIsEditingCustomer(false)}
          isLoading={isUpdatingCustomer}
          mode="edit"
          initialData={{
            firstName: customer.first_name || '',
            lastName: customer.last_name || '',
            phone: customer.phone || '',
            email: customer.email || '',
          }}
          onSubmit={async (data) => {
            try {
              setIsUpdatingCustomer(true);


              if (!customer?.customer_id) {
                throw new Error('Invalid customer ID');
              }
              

              const phoneToCheck = data.phone.replace(/\D/g, '');
              if (phoneToCheck !== customer.phone) {
                const { data: existingPhone, error: phoneError } = await supabase
                  .from('customers')
                  .select('customer_id, phone_number')
                  .eq('phone_number', phoneToCheck)
                  .neq('customer_id', customer.customer_id)
                  .maybeSingle();

                if (phoneError) {
                  throw phoneError;
                }

                if (existingPhone) {
                  Alert.alert(
                    'Phone Number Already Exists',
                    'This phone number is already associated with another account. Please use a different number.',
                    [{ text: 'OK' }]
                  );
                  return;
                }
              }


              if (data.email && data.email !== customer.email) {
                const { data: existingEmail, error: emailError } = await supabase
                  .from('customers')
                  .select('customer_id, email')
                  .eq('email', data.email)
                  .neq('customer_id', customer.customer_id)
                  .maybeSingle();

                if (emailError) {
                  throw emailError;
                }

                if (existingEmail) {
                  Alert.alert(
                    'Email Already Exists',
                    'This email address is already associated with another account. Please use a different email.',
                    [{ text: 'OK' }]
                  );
                  return;
                }
              }
              
              console.log('Attempting to update customer:', {
                customer_id: customer.customer_id,
                phone_number: phoneToCheck,
                data
              });


              const { data: existingCustomer, error: fetchError } = await supabase
                .from('customers')
                .select('*')
                .eq('customer_id', customer.customer_id)
                .single();

              console.log('Existing customer:', existingCustomer);

              if (fetchError || !existingCustomer) {
                console.error('Error fetching customer:', fetchError);
                throw new Error('Could not find customer to update');
              }


              const updateData = {
                first_name: data.firstName,
                last_name: data.lastName,
                phone_number: parseInt(phoneToCheck),
                email: data.email || null
              };
              console.log('Sending update with data:', updateData);


              const { data: updateResult, error: updateError } = await supabase
                .from('customers')
                .update(updateData)
                .eq('customer_id', existingCustomer.customer_id)
                .select();

              if (updateError) {
                console.error('Update failed:', updateError);
                throw updateError;
              }

              console.log('Update result:', updateResult);


              const { data: updatedCustomer, error: fetchError2 } = await supabase
                .from('customers')
                .select('*')
                .eq('customer_id', existingCustomer.customer_id)
                .single();

              if (fetchError2) {
                console.error('Error fetching updated customer:', fetchError2);
                throw fetchError2;
              }

              if (!updatedCustomer) {
                console.error('No customer data returned after update');
                throw new Error('Failed to fetch updated customer information');
              }

              console.log('Successfully updated customer:', updatedCustomer);


              const mappedCustomer = {
                customer_id: updatedCustomer.customer_id,
                first_name: updatedCustomer.first_name || '',
                last_name: updatedCustomer.last_name || '',
                phone: updatedCustomer.phone_number?.toString() || '',
                email: updatedCustomer.email || ''
              };
              

              useOrderStore.getState().setCustomer(mappedCustomer);
              
              setIsEditingCustomer(false);
            } catch (error) {
              console.error('Error updating customer:', error);
              Alert.alert('Error', 'Failed to update customer information. Please try again.');
            } finally {
              setIsUpdatingCustomer(false);
            }
          }}
        />
      )}
    </>
  );
}
