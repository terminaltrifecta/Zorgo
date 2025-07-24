import React, { useMemo, useCallback } from "react";
import { View, Text, Dimensions, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  withSequence,
} from "react-native-reanimated";
// import removed: displaying phone number now handled by parent component

const { width: screenWidth } = Dimensions.get("window");

interface CustomKeypadProps {
  onKeyPress: (key: string) => void;
  onBackspace: () => void;
  /**
   * Called when the user hits the clear button to wipe the current value.
   */
  onClear: () => void;
  maxLength?: number;
  currentValue: string;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export default function CustomKeypad({
  onKeyPress,
  onBackspace,
  onClear,
  maxLength = 10,
  currentValue,
}: CustomKeypadProps) {
  // Use full width with padding instead of fixed calculations
  const keypadWidth = screenWidth - 48; // Account for parent padding
  const keyWidth = (keypadWidth - 60) / 3; // spacing accounted
  const keyHeight = 64; // rectangular button height

  // Memoise the keys array so its reference is stable across renders
  const keys = useMemo(
    () => [
      ["1", "2", "3"],
      ["4", "5", "6"],
      ["7", "8", "9"],
      ["clear", "0", "backspace"],
    ],
    []
  );

  const KeyButton = React.memo(
    ({
      value,
      onPress: onPressProp,
      isBackspace = false,
      isEmpty = false,
      isClear = false,
    }: {
      value: string;
      onPress: () => void;
      isBackspace?: boolean;
      isEmpty?: boolean;
      isClear?: boolean;
    }) => {
      const scale = useSharedValue(1);
      const opacity = useSharedValue(1);

      const bgColor = useSharedValue("#FFFFFF");
      const borderColor = useSharedValue("#E5E7EB");

      const animatedStyle = useAnimatedStyle(() => ({
        transform: [{ scale: scale.value }],
        opacity: opacity.value,
        backgroundColor: bgColor.value,
        borderColor: borderColor.value,
      }));

      const handlePressIn = () => {
        scale.value = withSpring(0.92, { damping: 15, stiffness: 150 }); // Slower stiffness
        bgColor.value = withTiming("#F3E8FF", { duration: 150 });
        borderColor.value = withTiming("#C4B5FD", { duration: 150 });
      };

      const handlePressOut = () => {
        scale.value = withSpring(1, { damping: 15, stiffness: 150 }); // Slower stiffness
        bgColor.value = withTiming("#FFFFFF", { duration: 200 });
        borderColor.value = withTiming("#E5E7EB", { duration: 200 });
      };

      const handleHoverIn = () => {
        bgColor.value = withTiming("#F3E8FF", { duration: 150 });
        borderColor.value = withTiming("#C4B5FD", { duration: 150 });
      };

      const handleHoverOut = () => {
        bgColor.value = withTiming("#FFFFFF", { duration: 150 });
        borderColor.value = withTiming("#E5E7EB", { duration: 150 });
      };

      if (isEmpty) {
        return (
          <View
            style={{
              width: keyWidth,
              height: keyHeight,
              margin: 5,
            }}
          />
        );
      }

      // Disable numeric keys when max length reached. Clear & backspace are always enabled.
      const isDisabled = !isBackspace && !isClear && currentValue.length >= maxLength;

      return (
        <AnimatedPressable
          style={[
            {
              width: keyWidth,
              height: keyHeight,
              margin: 5,
              borderRadius: 16,
              backgroundColor: isDisabled ? "#E5E7EB" : bgColor.value,
              borderWidth: 2,
              borderColor: isDisabled ? "#D1D5DB" : borderColor.value,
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
          onHoverIn={handleHoverIn}
          onHoverOut={handleHoverOut}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          onPress={() => {
            // quick tap animation sequence
            scale.value = withSequence(
              withTiming(0.92, { duration: 150 }), // Slower duration
              withSpring(1, { damping: 15, stiffness: 150 }) // Slower stiffness
            );
            onPressProp(); // Call original onPress
          }}
          disabled={isDisabled}
        >
          {isBackspace ? (
            <Ionicons
              name="backspace"
              size={28}
              color={currentValue.length > 0 ? "#9333EA" : "#9CA3AF"}
            />
          ) : isClear ? (
            <Text
              style={{
                fontSize: 16,
                fontWeight: "700",
                color: "#DC2626", // red-600
              }}
            >
              Clear
            </Text>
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
      } else if (key === "clear") {
        onClear();
      } else if (key && key !== "") {
        onKeyPress(key);
      }
    },
    [onBackspace, onKeyPress, onClear]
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
      {/* No header/display – parent handles phone info */}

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
              isClear={key === "clear"}
              isEmpty={key === ""}
            />
          ))}
        </View>
      ))}

      {/* end container */}
    </View>
  );
}
