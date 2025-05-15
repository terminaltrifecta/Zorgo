// src/components/ui/AppModal.tsx
// (Create this new file and directory if they don't exist)

import React from "react";
import {
  View,
  Modal,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  TouchableWithoutFeedback,
  Text,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

const { width, height } = Dimensions.get("window");

interface AppModalProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  footer?: React.ReactNode; // Optional slot for buttons or other footer content
}

export const AppModal: React.FC<AppModalProps> = ({
  visible,
  onClose,
  title,
  children,
  footer,
}) => {

  // Prevent closing modal when tapping inside the content area
  const handleContentPress = (e: any) => {
    e.stopPropagation();
  };

  return (
    <Modal
      visible={visible}
      transparent
      onRequestClose={onClose} // Handle hardware back button on Android
    >
      {/* Use TouchableWithoutFeedback for the overlay to close on tap outside */}
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.modalOverlay}>
          {/* Use TouchableWithoutFeedback on content to prevent closing */}
          <TouchableWithoutFeedback onPress={handleContentPress}>
            <View
            >
              {/* Optional Header */}
              {title && (
                <View style={styles.modalHeader}>
                  <Text
                  >
                    {title}
                  </Text>
                  <TouchableOpacity onPress={onClose} style={styles.closeButton}>
                    <Ionicons
                      name="close"
                      size={24}
                      // Use text secondary color from theme, fallback if needed
                    />
                  </TouchableOpacity>
                </View>
              )}

              {/* Main Content Area */}
              <View style={styles.modalBody}>{children}</View>

              {/* Optional Footer Area */}
              {footer && <View style={styles.modalFooter}>{footer}</View>}
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
};

// Use styles similar to your original modal styles
const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.6)", // Darkened overlay slightly
  },
  modalContent: {
    width: width * 0.9, // Use percentage for responsiveness
    maxWidth: 500, // Max width for larger screens/tablets
    borderRadius: 16,
    padding: 20, // Adjusted padding
    maxHeight: height * 0.8, // Max height
    shadowColor: "#000", // Added shadow for depth
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
    borderBottomWidth: 1, // Add separator line
    borderBottomColor: 'rgba(128, 128, 128, 0.2)', // Use theme border color ideally
    paddingBottom: 12,
  },
  modalTitle: {
    fontSize: 20, // Slightly smaller title
    fontWeight: "bold",
    flex: 1, // Allow title to take space
    marginRight: 8, // Add margin to prevent overlap with close button
  },
  closeButton: {
    padding: 4, // Easier to tap
    marginLeft: "auto", // Push close button to the right if title is short
  },
  modalBody: {
    // Styles for the main content area if needed, often padding is enough
    marginBottom: 16, // Add space before footer
  },
  modalFooter: {
    // Styles for the footer container, e.g., for button alignment
    flexDirection: "row",
    justifyContent: "flex-end", // Align buttons to the right by default
    paddingTop: 12,
    borderTopWidth: 1, // Add separator line
    borderTopColor: 'rgba(128, 128, 128, 0.2)', // Use theme border color ideally
  },
  // Keep your button styles separate, they will be passed via the footer prop
});