"use client";

import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  SafeAreaView,
  StatusBar,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useOrderStore } from "../store";
import { supabase } from "../supabase/supabase";
import CustomKeypad from "../components/CustomKeypad";

export default function PhoneLookupScreen() {
  const router = useRouter();
  const { customer, setCustomer, clearCustomer } = useOrderStore();

  const [phoneNumber, setPhoneNumber] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showNameInput, setShowNameInput] = useState(false);
  const [phoneError, setPhoneError] = useState("");
  const [nameErrors, setNameErrors] = useState({
    firstName: false,
    lastName: false,
  });

  useEffect(() => {
    // Clear any previous customer data when component mounts
    clearCustomer();
  }, [clearCustomer]);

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
      // Simple customer lookup using Supabase directly
      const { data: customers, error } = await supabase
        .from('customers')
        .select('*')
        .eq('phone_number', phoneNumber)
        .limit(1);

      if (error) throw error;

      if (customers && customers.length > 0) {
        // Customer found, set their info and proceed
        const existingCustomer = customers[0];
        setCustomer({
          first_name: existingCustomer.first_name,
          last_name: existingCustomer.last_name,
          phone_number: phoneNumber,
          email: existingCustomer.email || undefined,
        });
        router.replace("/pages/kiosk");
      } else {
        // New customer, show name input
        setShowNameInput(true);
      }
    } catch (error: any) {
      setPhoneError(error.message || "Error looking up customer");
    } finally {
      setIsLoading(false);
    }
  };

  const validateNames = (): boolean => {
    const errors = {
      firstName: firstName.trim().length === 0,
      lastName: lastName.trim().length === 0,
    };

    setNameErrors(errors);
    return !errors.firstName && !errors.lastName;
  };

  const handleCreateCustomer = () => {
    if (!validateNames()) {
      return;
    }

    // Set customer info in store and proceed to menu
    setCustomer({
      first_name: firstName.trim(),
      last_name: lastName.trim(),
      phone_number: phoneNumber, // Already just digits from keypad
    });

    router.replace("/pages/kiosk");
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
                onPress={handleCreateCustomer}
                className="w-full bg-purple-600 p-4 rounded-xl shadow-lg"
                disabled={isLoading}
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
      <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />

      <View className="flex-1 px-8 py-6">
        {/* Header */}
        <View className="items-center mb-8">
          <Text className="text-5xl font-bold text-gray-800 mb-2">
            Let's Get Started
          </Text>
          <Text className="text-xl text-gray-600 text-center">
            Enter your phone number to begin your order
          </Text>
        </View>

        {/* Content Area */}
        <View className="flex-1 justify-center">
          <CustomKeypad
            onKeyPress={handleKeyPress}
            onBackspace={handleBackspace}
            currentValue={phoneNumber}
            maxLength={10}
          />

          {phoneError ? (
            <View className="mt-6 p-4 bg-red-50 border border-red-200 rounded-xl">
              <Text className="text-red-600 text-center font-medium">
                {phoneError}
              </Text>
            </View>
          ) : null}
        </View>

        {/* Continue Button at Bottom */}
        <View className="px-4 pb-6">
          <TouchableOpacity
            onPress={handlePhoneLookup}
            disabled={phoneNumber.length !== 10 || isLoading}
            className={`w-full p-4 rounded-xl shadow-lg ${
              phoneNumber.length === 10 && !isLoading
                ? "bg-purple-600"
                : "bg-gray-400"
            }`}
          >
            {isLoading ? (
              <View className="flex-row items-center justify-center">
                <ActivityIndicator size="small" color="white" />
                <Text className="text-white text-xl font-bold ml-2">
                  Looking up...
                </Text>
              </View>
            ) : (
              <Text className="text-white text-xl font-bold text-center">
                Continue
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}
