"use client";

import React, { useState, useEffect } from "react";
import { Dimensions } from "react-native";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  SafeAreaView,
  StatusBar,
  LayoutChangeEvent,
  StyleSheet,
  Pressable,
  Alert,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Animated, {
  useSharedValue,
  withTiming,
  useAnimatedStyle,
  withRepeat,
  withSequence,
} from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import { formatPhoneNumber } from "../lib/utils/formatters";
import { useRouter } from "expo-router";
import { useOrderStore } from "../store/useOrderStore";
import { supabase } from "../supabase/supabase";
import CustomKeypad from "../components/CustomKeypad";
import NewCustomerModal from "../components/NewCustomerModal";

export default function PhoneLookupScreen() {
  const router = useRouter();
  const { order, setCustomer, clearCustomer, fetchCustomerData } =
    useOrderStore();

  const [phoneNumber, setPhoneNumber] = useState("");
  const progress = useSharedValue(0);
  const textPulse = useSharedValue(1);

  const { width: screenWidth } = Dimensions.get("window");
  const componentWidth = Math.min(screenWidth * 0.8, 400);
  const [barWidth, setBarWidth] = useState(0);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showNameInput, setShowNameInput] = useState(false);
  const [phoneError, setPhoneError] = useState("");
  const [nameErrors, setNameErrors] = useState({
    firstName: false,
    lastName: false,
  });
  const [showNewCustomerModal, setShowNewCustomerModal] = useState(false);
  const [isCreatingCustomer, setIsCreatingCustomer] = useState(false);

  const { height: screenHeight } = Dimensions.get("window");

  // removed interactive card styles

  useEffect(() => {
    progress.value = withTiming(phoneNumber.length / 10, { duration: 300 });

    if (phoneNumber.length === 10) {
      textPulse.value = withRepeat(
        withSequence(
          withTiming(0.5, { duration: 600 }),
          withTiming(1, { duration: 600 })
        ),
        -1,
        true
      );
    } else {
      textPulse.value = 1;
    }
  }, [phoneNumber]);

  const animatedProgressStyle = useAnimatedStyle(() => ({
    width: barWidth * progress.value,
  }));

  const animatedTextStyle = useAnimatedStyle(() => ({
    opacity: textPulse.value,
  }));

  const handleKeyPress = (key: string) => {
    if (phoneNumber.length < 10) {
      const newPhoneNumber = phoneNumber + key;
      setPhoneNumber(newPhoneNumber);

      // Clear error when user starts typing
      if (phoneError) {
        setPhoneError("");
      }
    }
  };

  const handleBackspace = () => {
    setPhoneNumber((prev) => prev.slice(0, -1));

    // Clear error when user starts typing
    if (phoneError) {
      setPhoneError("");
    }
  };

  const handleClear = () => {
    setPhoneNumber("");

    // Clear error when user starts typing
    if (phoneError) {
      setPhoneError("");
    }
  };

  const validatePhoneNumber = (phone: string): boolean => {
    return phone.length === 10;
  };

  const handlePhoneLookup = async () => {
    if (!validatePhoneNumber(phoneNumber)) {
      setPhoneError("Please enter a valid 10-digit phone number");
      return;
    }

    setIsLoading(true);
    setPhoneError("");

    try {
      // Check if customer exists
      const { data: existingCustomers, error: lookupError } = await supabase
        .from("customers")
        .select("*")
        .eq("phone_number", parseInt(phoneNumber))
        .limit(1);

      if (lookupError) throw lookupError;

      if (existingCustomers && existingCustomers.length > 0) {
        // Existing customer - proceed to menu
        const customer = existingCustomers[0];
        setCustomer({
          customer_id: customer.customer_id,
          first_name: customer.first_name,
          last_name: customer.last_name,
          phone: customer.phone_number?.toString() || "",
          email: customer.email || "",
        });
        router.push("/pages/kiosk");
      } else {
        // New customer - show onboarding modal
        setShowNewCustomerModal(true);
      }
    } catch (error) {
      console.error("Error looking up customer:", error);
      setPhoneError("An error occurred. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleNewCustomerSubmit = async (data: {
    firstName: string;
    lastName: string;
    email?: string;
  }) => {
    setIsCreatingCustomer(true);
    try {
      // Check for duplicate email if one is provided
      if (data.email && data.email.trim()) {
        const { data: existingEmails, error: emailError } = await supabase
          .from('customers')
          .select('customer_id, email')
          .eq('email', data.email.trim());

        if (emailError) {
          console.error('Error checking for duplicate email:', emailError);
          throw new Error('Failed to check for duplicate email');
        }

        if (existingEmails && existingEmails.length > 0) {
          Alert.alert(
            'Email Already Exists',
            'This email address is already associated with another account. Please use a different email.',
            [{ text: 'OK' }]
          );
          setIsCreatingCustomer(false);
          return;
        }
      }

      // Create new customer
      const { data: newCustomer, error: createError } = await supabase
        .from("customers")
        .insert([
          {
            phone_number: parseInt(phoneNumber),
            first_name: data.firstName,
            last_name: data.lastName,
            email: data.email,
          },
        ])
        .select()
        .single();

      if (createError) throw createError;

      // Map database fields to Customer interface
      const mappedCustomer = {
        customer_id: newCustomer.customer_id,
        first_name: newCustomer.first_name || '',
        last_name: newCustomer.last_name || '',
        phone: newCustomer.phone_number?.toString() || '',
        email: newCustomer.email || '',
      };

      // Set the newly created customer in the store
      setCustomer(mappedCustomer);

      // Navigate to menu
      router.push("/pages/kiosk");
    } catch (error) {
      console.error("Error creating customer:", error);
      
      // Show more specific error message
      let errorMessage = "An error occurred while creating your account. Please try again.";
      
      // Handle specific error cases
      if (error instanceof Error) {
        if (error.message === 'Failed to check for duplicate email') {
          errorMessage = "Unable to verify email uniqueness. Please try again.";
        }
      }
      
      setPhoneError(errorMessage);
    } finally {
      setIsCreatingCustomer(false);
    }
  };

  const handleBackToPhone = () => {
    setShowNameInput(false);
    setFirstName("");
    setLastName("");
    setNameErrors({ firstName: false, lastName: false });
  };

  if (showNameInput) {
    return (
      <SafeAreaView className="flex-1 bg-[#F3E8FF]">
        <StatusBar barStyle="light-content" backgroundColor="#000000" />
        <View className="flex-1 bg-white">
          {/* Header */}
          <View className="bg-black p-6 flex-row items-center">
            <TouchableOpacity onPress={handleBackToPhone} className="mr-4">
              <Ionicons name="arrow-back" size={28} color="white" />
            </TouchableOpacity>
            <Text className="text-4xl font-bold text-white">Welcome!</Text>
          </View>

          <View className="flex-1 px-8 py-6 justify-between">
            <View className="flex-1 justify-center">
              <View className="bg-white rounded-2xl p-8 border border-gray-200 shadow-lg">
                <Text className="text-2xl font-bold text-gray-800 mb-2 text-center">
                  New Customer
                </Text>
                <Text className="text-gray-600 mb-8 text-center">
                  Please tell us your name to get started
                </Text>

                <View className="mb-6">
                  <Text className="text-gray-700 mb-2 font-medium">
                    First Name
                  </Text>
                  <TextInput
                    className={`p-4 text-lg border-2 rounded-xl bg-white ${
                      nameErrors.firstName
                        ? "border-red-500 bg-red-50"
                        : "border-gray-300"
                    }`}
                    value={firstName}
                    onChangeText={(text) => {
                      setFirstName(text);
                      if (nameErrors.firstName && text.trim().length > 0) {
                        setNameErrors((prev) => ({
                          ...prev,
                          firstName: false,
                        }));
                      }
                    }}
                    placeholder="Enter your first name"
                    placeholderTextColor="#9CA3AF"
                    autoCapitalize="words"
                  />
                  {nameErrors.firstName && (
                    <Text className="text-red-500 text-sm mt-1 ml-1">
                      First name is required
                    </Text>
                  )}
                </View>

                <View className="mb-6">
                  <Text className="text-gray-700 mb-2 font-medium">
                    Last Name
                  </Text>
                  <TextInput
                    className={`p-4 text-lg border-2 rounded-xl bg-white ${
                      nameErrors.lastName
                        ? "border-red-500 bg-red-50"
                        : "border-gray-300"
                    }`}
                    value={lastName}
                    onChangeText={(text) => {
                      setLastName(text);
                      if (nameErrors.lastName && text.trim().length > 0) {
                        setNameErrors((prev) => ({ ...prev, lastName: false }));
                      }
                    }}
                    placeholder="Enter your last name"
                    placeholderTextColor="#9CA3AF"
                    autoCapitalize="words"
                  />
                  {nameErrors.lastName && (
                    <Text className="text-red-500 text-sm mt-1 ml-1">
                      Last name is required
                    </Text>
                  )}
                </View>
              </View>
            </View>

            {/* Continue Button at Bottom */}
            <View className="px-4 pb-6">
              <TouchableOpacity
                className="w-full bg-purple-600 p-4 rounded-xl shadow-lg"
                disabled={isLoading}
                onPress={() => handleNewCustomerSubmit({ firstName, lastName })}
              >
                {isLoading ? (
                  <ActivityIndicator size="small" color="white" />
                ) : (
                  <Text className="text-white text-xl font-bold text-center">
                    Continue to Menu
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-white">
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

      <View className="flex-1 items-center justify-center px-6">
        <View className="w-full">
          {/* Header */}
          <View className="items-center mb-12">
            <Text className="text-6xl font-black text-purple-600 mb-6">
              Zorgo
            </Text>
            <Text className="text-2xl font-bold text-gray-800">
              Enter Phone Number
            </Text>
          </View>

          {/* Phone Display Card */}
          <View className="items-center mb-8">

            {/* Individual Digit Containers */}
            <View className="flex-row items-center justify-center mb-6">
              {/* First 3 digits with parentheses */}
              <Text className="text-2xl text-gray-400 mr-2">(</Text>
              {[0, 1, 2].map((index) => (
                <View
                  key={`phone-digit-${index}`}
                  className={`w-12 h-16 mx-1 rounded-xl border-2 items-center justify-center ${
                    phoneNumber[index]
                      ? "border-gray-200 bg-gray-50"
                      : "border-gray-200 bg-gray-50"
                  }`}
                >
                  <Text className="text-2xl font-bold text-gray-800">
                    {phoneNumber[index] || "_"}
                  </Text>
                </View>
              ))}
              <Text className="text-2xl text-gray-400 mx-2">)</Text>

              {/* Next 3 digits */}
              {[3, 4, 5].map((index) => (
                <View
                  key={`phone-digit-${index}`}
                  className={`w-12 h-16 mx-1 rounded-xl border-2 items-center justify-center ${
                    phoneNumber[index]
                      ? "border-gray-200 bg-gray-50"
                      : "border-gray-200 bg-gray-50"
                  }`}
                >
                  <Text className="text-2xl font-bold text-gray-800">
                    {phoneNumber[index] || "_"}
                  </Text>
                </View>
              ))}

              <Text className="text-2xl text-gray-400 mx-2">-</Text>

              {/* Last 4 digits */}
              {[6, 7, 8, 9].map((index) => (
                <View
                  key={`phone-digit-${index}`}
                  className={`w-12 h-16 mx-1 rounded-xl border-2 items-center justify-center ${
                    phoneNumber[index]
                      ? "border-gray-200 bg-gray-50"
                      : "border-gray-200 bg-gray-50"
                  }`}
                >
                  <Text className="text-2xl font-bold text-gray-800">
                    {phoneNumber[index] || "_"}
                  </Text>
                </View>
              ))}
            </View>
          </View>

          {/* Keypad */}
          <View className="items-center mb-8">
            <View className="w-full">
              <CustomKeypad
                onKeyPress={handleKeyPress}
                onBackspace={handleBackspace}
                onClear={handleClear}
                currentValue={phoneNumber}
                maxLength={10}
              />
            </View>

            {phoneError ? (
              <View className="mt-4 p-4 bg-red-50 border border-red-200 rounded-xl w-full mx-4">
                <Text className="text-red-600 text-center font-medium">
                  {phoneError}
                </Text>
              </View>
            ) : null}
          </View>

          {/* Continue Button */}
          <View className="items-center">
            <TouchableOpacity
              onPress={handlePhoneLookup}
              disabled={phoneNumber.length !== 10 || isLoading}
              className="h-16 rounded-2xl items-center justify-center w-full mx-4"
              style={{
                backgroundColor:
                  phoneNumber.length === 10 && !isLoading
                    ? "transparent"
                    : "#D1D5DB",
              }}
            >
              {phoneNumber.length === 10 && !isLoading && (
                <LinearGradient
                  colors={["#9333ea", "#7e22ce", "#5b21b6"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={{ ...StyleSheet.absoluteFillObject, borderRadius: 16 }}
                />
              )}
              <Animated.View
                style={[
                  {
                    flexDirection: "row",
                    alignItems: "center",
                  },
                  animatedTextStyle,
                ]}
              >
                <View
                  style={{
                    width: 20,
                    height: 20,
                    borderRadius: 10,
                    backgroundColor: "rgba(255,255,255,0.2)",
                    alignItems: "center",
                    justifyContent: "center",
                    marginRight: 8,
                  }}
                >
                  <View
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: 4,
                      backgroundColor: "#ffffff",
                    }}
                  />
                </View>
                <Text
                  style={{
                    fontSize: 18,
                    fontWeight: "700",
                    color: phoneNumber.length === 10 ? "#FFFFFF" : "#6B7280",
                  }}
                >
                  {phoneNumber.length === 10
                    ? "Continue to Order"
                    : "Enter Phone Number"}
                </Text>
              </Animated.View>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* New Customer Modal */}
      <NewCustomerModal
        visible={showNewCustomerModal}
        onClose={() => setShowNewCustomerModal(false)}
        onSubmit={handleNewCustomerSubmit}
        isLoading={isCreatingCustomer}
      />
    </SafeAreaView>
  );
}
