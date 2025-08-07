import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
  useWindowDimensions,
} from 'react-native';
import { z } from 'zod';

interface NewCustomerModalProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (data: { firstName: string; lastName: string; phone: string; email?: string }) => void;
  isLoading: boolean;
  mode?: 'create' | 'edit';
  initialData?: {
    firstName: string;
    lastName: string;
    phone: string;
    email?: string;
  };
}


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

const phoneSchema = z.string()
  .min(10, "Phone number must be 10 digits")
  .max(10, "Phone number must be 10 digits")
  .refine(
    (phone) => /^\d{10}$/.test(phone),
    "Phone number must contain only digits"
  );

const emailSchema = z.string()
  .email("Please enter a valid email address")
  .or(z.literal(''));

const formatPhoneNumber = (phone: string) => {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  
  if (digits.length === 0) return '';
  if (digits.length <= 3) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
};

const NewCustomerModal: React.FC<NewCustomerModalProps> = ({
  visible,
  onClose,
  onSubmit,
  isLoading,
  mode = 'create',
  initialData,
}) => {

  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const isLandscape = screenWidth > screenHeight;
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    email: '',
  });

  const [errors, setErrors] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    email: '',
  });

  const [showErrors, setShowErrors] = useState(false);
  const [focusedField, setFocusedField] = useState<string | null>(null);


  useEffect(() => {
    if (visible && initialData) {

      setFormData({
        firstName: initialData.firstName || '',
        lastName: initialData.lastName || '',
        phone: initialData.phone || '',
        email: initialData.email || '',
      });
    } else if (!visible || !initialData) {

      setFormData({ firstName: '', lastName: '', phone: '', email: '' });
      setErrors({ firstName: '', lastName: '', phone: '', email: '' });
      setShowErrors(false);
      setFocusedField(null);
    }
  }, [visible, initialData]);

  const validateField = (field: 'firstName' | 'lastName' | 'phone' | 'email', value: string) => {
    if (field === 'email' && !value) {
      return true;
    }

    try {
      if (field === 'email') {
        emailSchema.parse(value);
      } else if (field === 'phone') {
        phoneSchema.parse(value.replace(/\D/g, ''));
      } else {
        nameSchema.parse(value);
      }
      return true;
    } catch (err) {
      let errorMessage = 'Invalid input';
      if (err instanceof z.ZodError) {
        const zodError = err as z.ZodError;
        if (zodError.issues && zodError.issues.length > 0) {
          errorMessage = zodError.issues[0].message;
        }
      }
      return errorMessage;
    }
  };

  const handleSubmit = () => {

    const firstNameError = validateField('firstName', formData.firstName);
    const lastNameError = validateField('lastName', formData.lastName);
    const phoneError = mode === 'edit' ? validateField('phone', formData.phone) : true;
    const emailError = validateField('email', formData.email);

    const newErrors = {
      firstName: typeof firstNameError === 'string' ? firstNameError : '',
      lastName: typeof lastNameError === 'string' ? lastNameError : '',
      phone: mode === 'edit' && typeof phoneError === 'string' ? phoneError : '',
      email: typeof emailError === 'string' ? emailError : '',
    };

    setErrors(newErrors);
    setShowErrors(true);


    if (newErrors.firstName || newErrors.lastName || newErrors.phone || newErrors.email) {
      return;
    }


    onSubmit({
      firstName: formData.firstName.trim(),
      lastName: formData.lastName.trim(),
      phone: formData.phone.replace(/\D/g, ''),
      email: formData.email.trim() || undefined,
    });


    onClose();
                setFormData({ firstName: '', lastName: '', phone: '', email: '' });
    setErrors({ firstName: '', lastName: '', phone: '', email: '' });
    setShowErrors(false);
    setFocusedField(null);
  };

  const getBorderColor = (fieldName: string, hasError: boolean) => {
    if (hasError && showErrors) return 'border-red-500';
    if (focusedField === fieldName) return 'border-purple-500';
    return 'border-gray-200';
  };


  const modalWidth = Math.min(screenWidth * 0.9, isLandscape ? 800 : 600);
  const modalMaxHeight = screenHeight * 0.9;

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent={true}
      onRequestClose={onClose}
    >
      <View 
        className="bg-black/50 justify-center items-center p-4"
        style={{ 
          position: 'absolute',
          top: 0,
          left: 0,
          width: screenWidth, 
          height: screenHeight 
        }}
      >
        <View 
          className="bg-white rounded-3xl p-8 shadow-xl"
          style={{ 
            width: modalWidth,
            maxHeight: modalMaxHeight,
          }}
        >
          <View className="items-center mb-8">
            <Text className="text-4xl font-black text-purple-600 mb-2">
              {mode === 'edit' ? 'Edit Information' : 'Welcome!'}
            </Text>
            <Text className="text-xl text-gray-600 text-center font-medium">
              {mode === 'edit' ? 'Update your customer details' : "Let's get to know you better"}
            </Text>
          </View>

          <ScrollView className="mb-6">
            {/* First Name */}
            <View className="mb-6">
              <Text className="text-gray-700 mb-2 font-semibold text-lg">
                First Name<Text className="text-purple-600">*</Text>
              </Text>
              <View className={`
                rounded-xl border-2 bg-white h-[52px] justify-center
                ${getBorderColor('firstName', !!errors.firstName)}
              `}>
                <TextInput
                  className="px-4 h-[52px]"
                  style={{ 
                    fontSize: 18,
                    lineHeight: 22,
                    paddingVertical: 15,
                    fontFamily: 'SF-Pro-Display-Regular',
                  }}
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
                rounded-xl border-2 bg-white h-[52px] justify-center
                ${getBorderColor('lastName', !!errors.lastName)}
              `}>
                <TextInput
                  className="px-4 h-[52px]"
                  style={{ 
                    fontSize: 18,
                    lineHeight: 22,
                    paddingVertical: 15,
                    fontFamily: 'SF-Pro-Display-Regular',
                  }}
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

            {/* Phone Number - Only show in edit mode */}
            {mode === 'edit' && (
              <View className="mb-6">
                <Text className="text-gray-700 mb-2 font-semibold text-lg">
                  Phone Number<Text className="text-purple-600">*</Text>
                </Text>
                <View className={`
                  rounded-xl border-2 bg-white h-[52px] justify-center
                  ${getBorderColor('phone', !!errors.phone)}
                `}>
                  <TextInput
                    className="px-4 h-[52px]"
                    style={{ 
                      fontSize: 18,
                      lineHeight: 22,
                      paddingVertical: 15,
                      fontFamily: 'SF-Pro-Display-Regular',
                    }}
                    value={formatPhoneNumber(formData.phone)}
                    onChangeText={(text) => {

                      const digits = text.replace(/\D/g, '').substring(0, 10);
                      setFormData(prev => ({ ...prev, phone: digits }));
                    }}
                    onFocus={() => setFocusedField('phone')}
                    onBlur={() => setFocusedField(null)}
                    placeholder="(555) 123-4567"
                    keyboardType="number-pad"
                    placeholderTextColor="#9CA3AF"
                  />
                </View>
                {errors.phone && showErrors && (
                  <Text className="text-red-500 text-sm mt-2 font-medium">{errors.phone}</Text>
                )}
              </View>
            )}

            {/* Email (Optional) */}
            <View className="mb-8">
              <Text className="text-gray-700 mb-2 font-semibold text-lg">
                Email <Text className="text-gray-400 font-normal">(Optional)</Text>
              </Text>
              <View className={`
                rounded-xl border-2 bg-white h-[52px] justify-center
                ${getBorderColor('email', !!errors.email)}
              `}>
                <TextInput
                  className="px-4 h-[52px]"
                  style={{ 
                    fontSize: 18,
                    lineHeight: 22,
                    paddingVertical: 15,
                    fontFamily: 'SF-Pro-Display-Regular',
                  }}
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
                onPress={() => {

                  setFormData({ firstName: '', lastName: '', phone: '', email: '' });
                  setErrors({ firstName: '', lastName: '', phone: '', email: '' });
                  setShowErrors(false);
                  setFocusedField(null);
                  onClose();
                }}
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
                    {mode === 'edit' ? 'Save Changes' : 'Continue'}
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