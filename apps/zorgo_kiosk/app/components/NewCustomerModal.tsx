import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { z } from 'zod';

interface NewCustomerModalProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (data: { firstName: string; lastName: string; email?: string }) => void;
  isLoading: boolean;
}

// Validation schemas
const nameSchema = z.string()
  .min(1, "Name is required")
  .max(50, "Name is too long")
  .refine(
    (name) => {
      if (!name || typeof name !== 'string') return false;
      const trimmed = name.trim();
      return trimmed.length > 0 && /^[a-zA-Z'-]+$/.test(trimmed);
    }, 
    "Name can only contain letters, hyphens and apostrophes"
  );

const emailSchema = z.string()
  .email("Please enter a valid email address")
  .or(z.literal(''));

const NewCustomerModal: React.FC<NewCustomerModalProps> = ({
  visible,
  onClose,
  onSubmit,
  isLoading,
}) => {
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
  });

  const [errors, setErrors] = useState({
    firstName: '',
    lastName: '',
    email: '',
  });

  const [showErrors, setShowErrors] = useState(false);
  const [focusedField, setFocusedField] = useState<string | null>(null);

  const validateField = (field: 'firstName' | 'lastName' | 'email', value: string) => {
    if (field === 'email' && !value) {
      return true;
    }

    try {
      if (field === 'email') {
        emailSchema.parse(value);
      } else {
        nameSchema.parse(value);
      }
      return true;
    } catch (err) {
      let errorMessage = 'Invalid input';
      if (err instanceof z.ZodError && err.errors && err.errors.length > 0) {
        errorMessage = err.errors[0].message;
      }
      return errorMessage;
    }
  };

  const handleSubmit = () => {
    // Validate all fields
    const firstNameError = validateField('firstName', formData.firstName);
    const lastNameError = validateField('lastName', formData.lastName);
    const emailError = validateField('email', formData.email);

    const newErrors = {
      firstName: typeof firstNameError === 'string' ? firstNameError : '',
      lastName: typeof lastNameError === 'string' ? lastNameError : '',
      email: typeof emailError === 'string' ? emailError : '',
    };

    setErrors(newErrors);
    setShowErrors(true);

    // If there are any errors, don't submit
    if (newErrors.firstName || newErrors.lastName || newErrors.email) {
      return;
    }

    // Submit the data
    onSubmit({
      firstName: formData.firstName.trim(),
      lastName: formData.lastName.trim(),
      email: formData.email.trim() || undefined,
    });

    // Close the modal and reset form
    onClose();
    setFormData({ firstName: '', lastName: '', email: '' });
    setErrors({ firstName: '', lastName: '', email: '' });
    setShowErrors(false);
    setFocusedField(null);
  };

  const getBorderColor = (fieldName: string, hasError: boolean) => {
    if (hasError && showErrors) return 'border-red-500';
    if (focusedField === fieldName) return 'border-purple-500';
    return 'border-gray-200';
  };

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent={true}
      onRequestClose={onClose}
    >
      <View className="flex-1 bg-black/50 justify-center items-center p-4">
        <View className="bg-white w-full max-w-lg rounded-3xl p-8 shadow-xl">
          <View className="items-center mb-8">
            <Text className="text-4xl font-black text-purple-600 mb-2">
              Welcome!
            </Text>
            <Text className="text-xl text-gray-600 text-center font-medium">
              Let's get to know you better
            </Text>
          </View>

          <ScrollView className="mb-6">
            {/* First Name */}
            <View className="mb-6">
              <Text className="text-gray-700 mb-2 font-semibold text-lg">
                First Name<Text className="text-purple-600">*</Text>
              </Text>
              <View className={`
                rounded-xl overflow-hidden border-2
                ${getBorderColor('firstName', !!errors.firstName)}
              `}>
                <TextInput
                  className="p-4 text-lg bg-white"
                  style={{ outlineStyle: 'none' }}
                  value={formData.firstName}
                  onChangeText={(text) => {
                    setFormData(prev => ({ ...prev, firstName: text }));
                  }}
                  onFocus={() => setFocusedField('firstName')}
                  onBlur={() => setFocusedField(null)}
                  placeholder="Enter your first name"
                  autoCapitalize="words"
                  placeholderTextColor="#9CA3AF"
                />
              </View>
              {errors.firstName && showErrors && (
                <Text className="text-red-500 text-sm mt-2 font-medium">{errors.firstName}</Text>
              )}
            </View>

            {/* Last Name */}
            <View className="mb-6">
              <Text className="text-gray-700 mb-2 font-semibold text-lg">
                Last Name<Text className="text-purple-600">*</Text>
              </Text>
              <View className={`
                rounded-xl overflow-hidden border-2
                ${getBorderColor('lastName', !!errors.lastName)}
              `}>
                <TextInput
                  className="p-4 text-lg bg-white"
                  style={{ outlineStyle: 'none' }}
                  value={formData.lastName}
                  onChangeText={(text) => {
                    setFormData(prev => ({ ...prev, lastName: text }));
                  }}
                  onFocus={() => setFocusedField('lastName')}
                  onBlur={() => setFocusedField(null)}
                  placeholder="Enter your last name"
                  autoCapitalize="words"
                  placeholderTextColor="#9CA3AF"
                />
              </View>
              {errors.lastName && showErrors && (
                <Text className="text-red-500 text-sm mt-2 font-medium">{errors.lastName}</Text>
              )}
            </View>

            {/* Email (Optional) */}
            <View className="mb-8">
              <Text className="text-gray-700 mb-2 font-semibold text-lg">
                Email <Text className="text-gray-400 font-normal">(Optional)</Text>
              </Text>
              <View className={`
                rounded-xl overflow-hidden border-2
                ${getBorderColor('email', !!errors.email)}
              `}>
                <TextInput
                  className="p-4 text-lg bg-white"
                  style={{ outlineStyle: 'none' }}
                  value={formData.email}
                  onChangeText={(text) => {
                    setFormData(prev => ({ ...prev, email: text }));
                  }}
                  onFocus={() => setFocusedField('email')}
                  onBlur={() => setFocusedField(null)}
                  placeholder="Enter your email"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  placeholderTextColor="#9CA3AF"
                />
              </View>
              {errors.email && showErrors && (
                <Text className="text-red-500 text-sm mt-2 font-medium">{errors.email}</Text>
              )}
            </View>

            {/* Buttons */}
            <View className="flex-row gap-4">
              <TouchableOpacity
                className="flex-1 rounded-xl p-4 bg-gray-100 border-2 border-gray-200"
                onPress={onClose}
                disabled={isLoading}
              >
                <Text className="text-gray-700 text-lg font-semibold text-center">
                  Cancel
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                className={`flex-1 rounded-xl p-4 ${
                  isLoading 
                    ? 'bg-purple-400' 
                    : 'bg-purple-600 active:bg-purple-700'
                }`}
                onPress={handleSubmit}
                disabled={isLoading}
              >
                {isLoading ? (
                  <ActivityIndicator color="white" />
                ) : (
                  <Text className="text-white text-lg font-semibold text-center">
                    Continue
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

export default NewCustomerModal; 