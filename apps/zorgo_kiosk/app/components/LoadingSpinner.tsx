import React from "react";
import { View, Text, ActivityIndicator, ViewStyle } from "react-native";

interface LoadingSpinnerProps {
  size?: "small" | "large";
  color?: string;
  text?: string;
  textColor?: string;
  containerStyle?: ViewStyle;
  fullScreen?: boolean;
}

export default function LoadingSpinner({
  size = "large",
  color = "#9333EA", // Purple-600
  text,
  textColor = "#6B7280", // Gray-500
  containerStyle,
  fullScreen = false,
}: LoadingSpinnerProps) {
  const Container = fullScreen ? View : React.Fragment;
  const containerProps = fullScreen
    ? { className: "flex-1 justify-center items-center bg-white" }
    : {};

  return (
    <Container {...containerProps}>
      <View
        className={`items-center justify-center ${fullScreen ? "" : "p-4"}`}
        style={containerStyle}
      >
        <ActivityIndicator size={size} color={color} />
        {text && (
          <Text
            className={`mt-3 text-center font-medium ${
              size === "large" ? "text-lg" : "text-base"
            }`}
            style={{ color: textColor }}
          >
            {text}
          </Text>
        )}
      </View>
    </Container>
  );
}

// Pre-configured spinner variants for common use cases
export const KioskLoadingSpinner = (
  props: Omit<LoadingSpinnerProps, "color" | "size">
) => <LoadingSpinner {...props} size="large" color="#9333EA" />;

export const PaymentLoadingSpinner = (
  props: Omit<LoadingSpinnerProps, "color" | "text">
) => <LoadingSpinner {...props} color="#9333EA" text="Processing payment..." />;

export const ReaderDiscoverySpinner = (
  props: Omit<LoadingSpinnerProps, "color" | "text">
) => (
  <LoadingSpinner
    {...props}
    color="#9333EA"
    text="Discovering payment readers..."
  />
);
