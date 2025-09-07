import React from 'react';
import { Modal, View, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CategorizedError, getErrorDisplayInfo } from '../lib/errors';

interface ErrorModalProps {
  visible: boolean;
  error: CategorizedError | null;
  onClose: () => void;
  onRetry?: () => void;
}

export const ErrorModal: React.FC<ErrorModalProps> = ({
  visible,
  error,
  onClose,
  onRetry
}) => {
  if (!error) return null;

  const errorDisplay = getErrorDisplayInfo(error);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View className="flex-1 bg-black/50 justify-center items-center p-4">
        <View className="bg-white rounded-2xl p-6 max-w-md w-full">
          {/* Error Icon and Category */}
          <View className="items-center mb-4">
            <View className="w-16 h-16 bg-red-100 rounded-full items-center justify-center mb-3">
              <Text className="text-2xl">{errorDisplay.icon}</Text>
            </View>
            <Text className="text-lg font-semibold text-gray-800 capitalize">
              {errorDisplay.category.replace('_', ' ')} Error
            </Text>
          </View>

          {/* User-friendly message */}
          <Text className="text-center text-gray-700 text-base mb-4">
            {errorDisplay.userMessage}
          </Text>

          {/* Suggested action */}
          {errorDisplay.suggestedAction && (
            <View className="bg-blue-50 p-3 rounded-lg mb-4">
              <Text className="text-blue-800 text-sm font-medium">
                💡 Suggestion:
              </Text>
              <Text className="text-blue-700 text-sm mt-1">
                {errorDisplay.suggestedAction}
              </Text>
            </View>
          )}

          {/* Technical details (collapsed by default) */}
          <View className="bg-gray-50 p-3 rounded-lg mb-4">
            <Text className="text-gray-600 text-xs font-medium mb-1">
              Technical Details:
            </Text>
            <Text className="text-gray-500 text-xs">
              Code: {errorDisplay.code}
            </Text>
            <Text className="text-gray-500 text-xs">
              Message: {errorDisplay.message}
            </Text>
          </View>

          {/* Action buttons */}
          <View className="flex-row gap-3">
            {errorDisplay.canRetry && onRetry && (
              <TouchableOpacity
                onPress={onRetry}
                className="flex-1 bg-blue-600 p-3 rounded-lg"
              >
                <Text className="text-white text-center font-semibold">
                  Try Again
                </Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              onPress={onClose}
              className={`flex-1 bg-gray-200 p-3 rounded-lg ${
                errorDisplay.canRetry ? '' : 'flex-[2]'
              }`}
            >
              <Text className="text-gray-800 text-center font-semibold">
                {errorDisplay.canRetry ? 'Cancel' : 'Close'}

              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};