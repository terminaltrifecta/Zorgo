import React from "react";
import { View, Modal, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";

export default function StyledModal({
  header,
  onClose,
  isVisible,
  children,
}: any) {
  return (
    <Modal
      visible={isVisible}
      transparent={true}
      animationType="none"
      onRequestClose={onClose}
    >
      <BlurView
        intensity={30}
        className="items-center justify-center flex h-full"
      >
        <TouchableOpacity
          className="absolute w-screen h-screen"
          onPress={onClose}
        />
        <View className="bg-white rounded-lg shadow-lg">
          <View>
            <View className="rounded-t-lg py-4 px-12 min-w-72 bg-purple-600 text-white font-bold">
              <View className="text-white text-lg text-center">{header}</View>
              <TouchableOpacity
                onPress={onClose}
                className="absolute top-1 right-1 justify-center"
              >
                <Ionicons name="close-circle" size={28} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          </View>
          {children}
        </View>
      </BlurView>
    </Modal>
  );
}
