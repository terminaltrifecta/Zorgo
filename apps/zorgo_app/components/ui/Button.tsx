import React from "react";
import { TouchableOpacity, TouchableOpacityProps } from "react-native";
import { Text, TextProps } from "react-native";

interface CustomButtonProps extends TouchableOpacityProps {
  variant?: "primary" | "outline";
  children?: React.ReactNode;
  // Add any other specific props your button might need, e.g., isLoading, icon
}

export const CustomButton: React.FC<CustomButtonProps> = ({
  className,
  variant = "primary", // Default variant
  children,
  disabled, // Standard TouchableOpacity prop
  ...props
}) => {
  const baseStyle =
    "py-3 px-4 rounded-lg shadow-sm flex-row items-center justify-center active:opacity-80";

  // Define styles based on variant and disabled state
  let variantStyle = "";
  let textStyle = "";

  if (disabled) {
    variantStyle = "bg-gray-300"; // Disabled background
    textStyle = "text-gray-500"; // Disabled text color
  } else if (variant === "primary") {
    variantStyle = "bg-[#7B3FF2]"; // Purple from your SettingsScreen
    textStyle = "text-white";
  } else if (variant === "outline") {
    variantStyle = "border border-[#7B3FF2] bg-transparent";
    textStyle = "text-[#7B3FF2]";
  }

  // Style children (handles string or Text component children)
  const styledChildren = React.Children.map(children, (child) => {
    if (typeof child === "string") {
      return (
        <Text className={`font-semibold text-base ${textStyle}`}>{child}</Text>
      );
    }
    // If child is a Text component, clone it with new styles
    if (React.isValidElement(child) && child.type === Text) {
      // @ts-ignore // child.props.className might not be strictly typed on Text
      const originalChildClassName = child.props.className || "";
      return React.cloneElement(child as React.ReactElement<TextProps>, {
        className: `${originalChildClassName} ${textStyle} font-semibold text-base`,
      });
    }
    return child; // Return other children as is (e.g., icons)
  });

  return (
    <TouchableOpacity
      className={`${baseStyle} ${variantStyle} ${className}`}
      disabled={disabled} // Apply disabled prop
      {...props}
    >
      {styledChildren}
    </TouchableOpacity>
  );
};
