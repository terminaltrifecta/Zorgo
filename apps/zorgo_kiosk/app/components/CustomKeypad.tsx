import React, { useMemo, useCallback } from "react";
import { View, Text, Dimensions, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { formatPhoneNumber } from "../lib/utils/formatters";

const { width: screenWidth } = Dimensions.get("window");

interface CustomKeypadProps {
  onKeyPress: (key: string) => void;
  onBackspace: () => void;
  maxLength?: number;
  currentValue: string;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export default function CustomKeypad({
  onKeyPress,
  onBackspace,
  maxLength = 10,
  currentValue,
}: CustomKeypadProps) {
  const keypadWidth = Math.min(screenWidth * 0.8, 400);
  const keySize = (keypadWidth - 60) / 3; // 3 keys per row with spacing

  // Memoise the keys array so its reference is stable across renders
  const keys = useMemo(
    () => [
      ["1", "2", "3"],
      ["4", "5", "6"],
      ["7", "8", "9"],
      ["", "0", "backspace"],
    ],
    []
  );

  const KeyButton = React.memo(
    ({
      value,
      onPress,
      isBackspace = false,
      isEmpty = false,
    }: {
      value: string;
      onPress: () => void;
      isBackspace?: boolean;
      isEmpty?: boolean;
    }) => {
      const scale = useSharedValue(1);
      const opacity = useSharedValue(1);

      const animatedStyle = useAnimatedStyle(() => ({
        transform: [{ scale: scale.value }],
        opacity: opacity.value,
      }));

      const handlePressIn = () => {
        scale.value = withSpring(0.95, { damping: 15, stiffness: 200 });
        opacity.value = withTiming(0.7, { duration: 100 });
      };

      const handlePressOut = () => {
        scale.value = withSpring(1, { damping: 15, stiffness: 200 });
        opacity.value = withTiming(1, { duration: 100 });
      };

      if (isEmpty) {
        return (
          <View
            style={{
              width: keySize,
              height: keySize,
              margin: 5,
            }}
          />
        );
      }

      const isDisabled = !isBackspace && currentValue.length >= maxLength;

      return (
        <AnimatedPressable
          style={[
            {
              width: keySize,
              height: keySize,
              margin: 5,
              borderRadius: 16,
              backgroundColor: isDisabled ? "#E5E7EB" : "#FFFFFF",
              borderWidth: 2,
              borderColor: isDisabled ? "#D1D5DB" : "#E5E7EB",
              shadowColor: "#9333EA",
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: isDisabled ? 0 : 0.1,
              shadowRadius: 8,
              elevation: isDisabled ? 0 : 4,
              justifyContent: "center",
              alignItems: "center",
            },
            animatedStyle,
          ]}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          onPress={onPress}
          disabled={isDisabled}
        >
          {isBackspace ? (
            <Ionicons
              name="backspace"
              size={28}
              color={currentValue.length > 0 ? "#9333EA" : "#9CA3AF"}
            />
          ) : (
            <Text
              style={{
                fontSize: 32,
                fontWeight: "600",
                color: isDisabled ? "#9CA3AF" : "#1F2937",
              }}
            >
              {value}
            </Text>
          )}
        </AnimatedPressable>
      );
    }
  );

  // Stable callbacks so children are not recreated unnecessarily
  const handleKeyWrapper = useCallback(
    (key: string) => {
      if (key === "backspace") {
        onBackspace();
      } else if (key && key !== "") {
        onKeyPress(key);
      }
    },
    [onBackspace, onKeyPress]
  );

  return (
    <View
      style={{
        width: keypadWidth,
        alignSelf: "center",
        backgroundColor: "#F9FAFB",
        borderRadius: 24,
        padding: 20,
        borderWidth: 1,
        borderColor: "#E5E7EB",
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 16,
        elevation: 8,
      }}
    >
      {/* Header */}
      <View style={{ marginBottom: 20, alignItems: "center" }}>
        <Text
          style={{
            fontSize: 18,
            fontWeight: "600",
            color: "#6B7280",
            marginBottom: 8,
          }}
        >
          Enter Phone Number
        </Text>
        <View
          style={{
            backgroundColor: "#F3E8FF",
            paddingHorizontal: 20,
            paddingVertical: 12,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: "#D8B4FE",
            minWidth: 220,
            alignItems: "center",
          }}
        >
          <Text
            style={{
              fontSize: 24,
              fontWeight: "700",
              color: "#9333EA",
              fontFamily: "monospace",
              letterSpacing: 1,
            }}
          >
            {formatPhoneNumber(currentValue)}
          </Text>
        </View>
      </View>

      {/* Keypad Grid */}
      {keys.map((row, rowIndex) => (
        <View
          key={rowIndex}
          style={{
            flexDirection: "row",
            justifyContent: "center",
            marginBottom: 5,
          }}
        >
          {row.map((key, keyIndex) => (
            <KeyButton
              key={`${rowIndex}-${keyIndex}`}
              value={key}
              onPress={() => handleKeyWrapper(key)}
              isBackspace={key === "backspace"}
              isEmpty={key === ""}
            />
          ))}
        </View>
      ))}

      {/* Progress Indicator */}
      <View
        style={{
          marginTop: 20,
          alignItems: "center",
        }}
      ></View>
    </View>
  );
}
