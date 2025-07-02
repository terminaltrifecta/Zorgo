import React, { useState } from "react";
import { View, Text, TextInput, Alert } from "react-native";
import { useAppSelector, useAppDispatch } from "../redux/store";
import {
  setCustomerFirstName,
  setCustomerLastName,
  setCustomerEmail,
  setCustomerPhone,
} from "../redux/slices/salesSlice";

interface CustomerInfoFormProps {
  className?: string;
}

export default function CustomerInfoForm({
  className = "",
}: CustomerInfoFormProps) {
  const dispatch = useAppDispatch();
  const customer = useAppSelector((state) => state.sales.workingOrder.customer);
  const [errors, setErrors] = useState({
    firstName: false,
    lastName: false,
    phone: false,
  });

  // Phone validation (basic - digits and common formatting)
  const validatePhone = (phone: string): boolean => {
    const phoneRegex = /^[\d\s\-\(\)\+]{10,}$/;
    return phoneRegex.test(phone);
  };

  const handleFirstNameChange = (text: string) => {
    dispatch(setCustomerFirstName(text));
    if (errors.firstName && text.trim().length > 0) {
      setErrors((prev) => ({ ...prev, firstName: false }));
    }
  };

  const handleLastNameChange = (text: string) => {
    dispatch(setCustomerLastName(text));
    if (errors.lastName && text.trim().length > 0) {
      setErrors((prev) => ({ ...prev, lastName: false }));
    }
  };

  const handlePhoneChange = (text: string) => {
    // Allow only digits, spaces, hyphens, parentheses, and plus sign
    const cleanedText = text.replace(/[^\d\s\-\(\)\+]/g, "");
    dispatch(setCustomerPhone(cleanedText));
    if (
      errors.phone &&
      (cleanedText.trim().length === 0 || validatePhone(cleanedText))
    ) {
      setErrors((prev) => ({ ...prev, phone: false }));
    }
  };

  // Validation function that can be called from parent component
  const validateForm = (): boolean => {
    const newErrors = {
      firstName: customer.first_name.trim().length === 0,
      lastName: customer.last_name.trim().length === 0,
      phone:
        customer.phone_number.trim().length === 0 ||
        !validatePhone(customer.phone_number),
    };

    setErrors(newErrors);

    if (
      newErrors.firstName ||
      newErrors.lastName ||
      newErrors.phone
    ) {
      const errorMessages = [];
      if (newErrors.firstName) errorMessages.push("First name is required");
      if (newErrors.lastName) errorMessages.push("Last name is required");

      if (newErrors.phone) {
        errorMessages.push(
          customer.phone_number.trim() === ""
            ? "Phone number is required"
            : "Invalid phone number format"
        );
      }

      Alert.alert("Customer Information Required", errorMessages.join("\n• "));
      return false;
    }

    return true;
  };

  return (
    <View className={`${className}`}>
      <Text className="text-lg font-semibold text-purple-800 mb-3">
        Customer Information
      </Text>

      {/* First and Last Name Row */}
      <View className="flex-row gap-2 mb-3">
        <View className="flex-1">
          <TextInput
            value={customer.first_name}
            onChangeText={handleFirstNameChange}
            placeholder="First Name"
            placeholderTextColor="#a78bfa"
            className={`p-3 text-base text-purple-700 border-2 rounded-xl ${
              errors.firstName
                ? "border-red-500 bg-red-50"
                : "border-purple-300 bg-white"
            }`}
          />
        </View>
        <View className="flex-1">
          <TextInput
            value={customer.last_name}
            onChangeText={handleLastNameChange}
            placeholder="Last Name"
            placeholderTextColor="#a78bfa"
            className={`p-3 text-base text-purple-700 border-2 rounded-xl ${
              errors.lastName
                ? "border-red-500 bg-red-50"
                : "border-purple-300 bg-white"
            }`}
          />
        </View>
      </View>

      {/* Phone */}
      <View className="mb-3">
        <TextInput
          value={customer.phone_number}
          onChangeText={handlePhoneChange}
          placeholder="Phone Number"
          placeholderTextColor="#a78bfa"
          keyboardType="phone-pad"
          className={`p-3 text-base text-purple-700 border-2 rounded-xl ${
            errors.phone
              ? "border-red-500 bg-red-50"
              : "border-purple-300 bg-white"
          }`}
        />
      </View>
    </View>
  );
}

// Export the validation function for external use
export { CustomerInfoForm };
