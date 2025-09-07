import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  Alert,
  StyleSheet,
  Keyboard,
  TouchableWithoutFeedback,
  Dimensions,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSequence,
  withDelay,
  Easing,
} from "react-native-reanimated";

interface PhoneNumberModalProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (phoneNumber: string) => void;
  isLoading: boolean;
}

const PhoneNumberModal: React.FC<PhoneNumberModalProps> = ({
  visible,
  onClose,
  onSubmit,
  isLoading,
}) => {
  const [phoneNumber, setPhoneNumber] = useState("");
  const [formattedPhoneNumber, setFormattedPhoneNumber] = useState("");
  
  // Animation values
  const modalScale = useSharedValue(0.8);
  const modalOpacity = useSharedValue(0);
  const headerTranslateY = useSharedValue(-20);
  const inputTranslateY = useSharedValue(20);
  const buttonTranslateY = useSharedValue(20);
  
  // Entry animations
  useEffect(() => {
    if (visible) {
      modalScale.value = withTiming(1, { duration: 300, easing: Easing.out(Easing.back(1.5)) });
      modalOpacity.value = withTiming(1, { duration: 300 });
      headerTranslateY.value = withDelay(150, withTiming(0, { duration: 300, easing: Easing.out(Easing.quad) }));
      inputTranslateY.value = withDelay(250, withTiming(0, { duration: 300, easing: Easing.out(Easing.quad) }));
      buttonTranslateY.value = withDelay(350, withTiming(0, { duration: 300, easing: Easing.out(Easing.quad) }));
    } else {
      // Reset animation values when modal closes
      modalScale.value = 0.8;
      modalOpacity.value = 0;
      headerTranslateY.value = -20;
      inputTranslateY.value = 20;
      buttonTranslateY.value = 20;
    }
  }, [visible]);
  
  // Format phone number as user types
  const handlePhoneNumberChange = (text: string) => {
    // Keep only digits
    const digits = text.replace(/\D/g, "").substring(0, 10);
    setPhoneNumber(digits);
    
    // Format for display
    if (digits.length === 0) {
      setFormattedPhoneNumber("");
    } else if (digits.length <= 3) {
      setFormattedPhoneNumber(`(${digits}`);
    } else if (digits.length <= 6) {
      setFormattedPhoneNumber(`(${digits.substring(0, 3)}) ${digits.substring(3)}`);
    } else {
      setFormattedPhoneNumber(
        `(${digits.substring(0, 3)}) ${digits.substring(3, 6)}-${digits.substring(6)}`
      );
    }
  };

  const handleSubmit = () => {
    if (phoneNumber.length < 10) {
      Alert.alert("Invalid Number", "Please enter a complete 10-digit phone number.");
      // Shake animation for invalid input
      inputTranslateY.value = withSequence(
        withTiming(-5, { duration: 50 }),
        withTiming(5, { duration: 50 }),
        withTiming(-5, { duration: 50 }),
        withTiming(5, { duration: 50 }),
        withTiming(0, { duration: 50 })
      );
      return;
    }
    onSubmit(phoneNumber);
  };
  
  // Animated styles
  const modalContainerStyle = useAnimatedStyle(() => ({
    opacity: modalOpacity.value,
    transform: [{ scale: modalScale.value }],
  }));
  
  const headerStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: headerTranslateY.value }],
    opacity: withTiming(headerTranslateY.value === 0 ? 1 : 0, { duration: 200 }),
  }));
  
  const inputStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: inputTranslateY.value }],
    opacity: withTiming(inputTranslateY.value === 0 ? 1 : 0, { duration: 200 }),
  }));
  
  const buttonStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: buttonTranslateY.value }],
    opacity: withTiming(buttonTranslateY.value === 0 ? 1 : 0, { duration: 200 }),
  }));

  return (
    <Modal
      animationType="fade"
      transparent={true}
      visible={visible}
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
        <View style={styles.modalOverlay}>
          <LinearGradient
            colors={["rgba(147, 51, 234, 0.9)", "rgba(126, 34, 206, 0.95)"]}
            style={StyleSheet.absoluteFill}
          />
          
          <Animated.View style={[styles.modalContainer, modalContainerStyle]}>
            <View style={styles.modalHeader}>
              <Animated.View style={headerStyle}>
                <MaterialCommunityIcons name="account-circle" size={64} color="#9333ea" style={styles.icon} />
                <Text style={styles.title}>Customer Phone</Text>
                <Text style={styles.subtitle}>
                  Enter your phone number to get personalized recommendations
                </Text>
              </Animated.View>
            </View>
            
            <Animated.View style={[styles.inputContainer, inputStyle]}>
              <Text style={styles.inputLabel}>Phone Number</Text>
              <View style={styles.phoneInputWrapper}>
                <Text style={styles.countryCode}>+1</Text>
                <TextInput
                  style={styles.input}
                  value={formattedPhoneNumber}
                  onChangeText={handlePhoneNumberChange}
                  placeholder="(555) 123-4567"
                  placeholderTextColor="#9ca3af"
                  keyboardType="number-pad"
                  maxLength={14} // (XXX) XXX-XXXX
                  autoFocus
                />
                {phoneNumber.length > 0 && (
                  <TouchableOpacity 
                    style={styles.clearButton}
                    onPress={() => {
                      setPhoneNumber("");
                      setFormattedPhoneNumber("");
                    }}
                  >
                    <MaterialCommunityIcons name="close-circle" size={20} color="#9ca3af" />
                  </TouchableOpacity>
                )}
              </View>
            </Animated.View>
            
            <Animated.View style={[styles.buttonContainer, buttonStyle]}>
              <TouchableOpacity
                style={[
                  styles.submitButton,
                  phoneNumber.length < 10 && styles.submitButtonDisabled,
                ]}
                onPress={handleSubmit}
                disabled={isLoading || phoneNumber.length < 10}
              >
                {isLoading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <>
                    <Text style={styles.submitButtonText}>Continue</Text>
                    <MaterialCommunityIcons name="arrow-right" size={20} color="white" />
                  </>
                )}
              </TouchableOpacity>
              
              <TouchableOpacity
                onPress={onClose}
                style={styles.cancelButton}
                disabled={isLoading}
              >
                <Text style={styles.cancelButtonText}>Skip for now</Text>
              </TouchableOpacity>
            </Animated.View>
          </Animated.View>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
};

const { width } = Dimensions.get("window");
const modalWidth = Math.min(width * 0.85, 400);

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  modalContainer: {
    width: modalWidth,
    backgroundColor: "white",
    borderRadius: 24,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 15,
  },
  modalHeader: {
    alignItems: "center",
    paddingTop: 24,
    paddingBottom: 16,
  },
  icon: {
    alignSelf: "center",
    marginBottom: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#1f2937",
    textAlign: "center",
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: "#6b7280",
    textAlign: "center",
    paddingHorizontal: 24,
    marginBottom: 8,
  },
  inputContainer: {
    paddingHorizontal: 24,
    marginBottom: 24,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: "500",
    color: "#4b5563",
    marginBottom: 8,
  },
  phoneInputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#d1d5db",
    borderRadius: 12,
    backgroundColor: "#f9fafb",
    overflow: "hidden",
  },
  countryCode: {
    paddingHorizontal: 12,
    paddingVertical: 16,
    fontSize: 18,
    fontWeight: "500",
    color: "#4b5563",
    borderRightWidth: 1,
    borderRightColor: "#e5e7eb",
  },
  input: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 16,
    fontSize: 18,
    color: "#1f2937",
  },
  clearButton: {
    padding: 12,
  },
  buttonContainer: {
    paddingHorizontal: 24,
    paddingBottom: 24,
  },
  submitButton: {
    backgroundColor: "#9333ea",
    borderRadius: 12,
    paddingVertical: 16,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },
  submitButtonDisabled: {
    backgroundColor: "#d8b4fe",
  },
  submitButtonText: {
    color: "white",
    fontSize: 18,
    fontWeight: "600",
    marginRight: 8,
  },
  cancelButton: {
    paddingVertical: 12,
    alignItems: "center",
  },
  cancelButtonText: {
    color: "#6b7280",
    fontSize: 16,
  },
});

export default PhoneNumberModal; 