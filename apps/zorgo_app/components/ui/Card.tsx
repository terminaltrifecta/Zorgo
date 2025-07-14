import React from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ViewProps,
  TextProps,
  TouchableOpacityProps,
} from "react-native";

// Custom Card Components
// You would typically place these in a file like 'components/CustomCard.tsx'
// and import them where needed.

interface CustomCardProps extends ViewProps {
  children?: React.ReactNode;
  // Add any other specific props your card might need
}

export const CustomCard: React.FC<CustomCardProps> = ({
  className,
  children,
  ...props
}) => (
  <View
    className={`bg-white rounded-lg shadow-md border border-gray-200 ${className}`}
    {...props}
  >
    {children}
  </View>
);

export const CustomCardContent: React.FC<CustomCardProps> = ({
  className,
  children,
  ...props
}) => (
  <View className={`p-4 ${className}`} {...props}>
    {children}
  </View>
);

interface CustomCardTitleProps extends TextProps {
  children?: React.ReactNode;
  // Add any other specific props
}

export const CustomCardTitle: React.FC<CustomCardTitleProps> = ({
  className,
  children,
  ...props
}) => (
  <Text
    className={`text-lg font-semibold text-gray-800 ${className}`}
    {...props}
  >
    {children}
  </Text>
);

interface CustomCardDescriptionProps extends TextProps {
  children?: React.ReactNode;
  // Add any other specific props
}

export const CustomCardDescription: React.FC<CustomCardDescriptionProps> = ({
  className,
  children,
  ...props
}) => (
  <Text className={`text-sm text-gray-600 ${className}`} {...props}>
    {children}
  </Text>
);
