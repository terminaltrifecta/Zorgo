import React, { useMemo, useCallback } from "react";
import { View, Text, useWindowDimensions, TouchableWithoutFeedback } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  withSequence,
} from "react-native-reanimated";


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

const AnimatedView = Animated.createAnimatedComponent(View);

export default function CustomKeypad({
  onKeyPress,
  onBackspace,
  onClear,
  maxLength = 10,
  currentValue,
}: CustomKeypadProps) {
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const isLandscape = screenWidth > screenHeight;
  
  const keypadWidth = screenWidth - 48;
  const keyWidth = (keypadWidth - 60) / 3;
  const keyHeight = isLandscape ? 56 : 64;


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

      const isPressed = useSharedValue(false);
      const scale = useSharedValue(1);

      const animatedStyle = useAnimatedStyle(() => {
        return {
          transform: [{ scale: scale.value }],
          backgroundColor: isPressed.value ? "#F3E8FF" : "#FFFFFF",
          borderColor: isPressed.value ? "#C4B5FD" : "#E5E7EB",
        };
      });

      const handlePressIn = () => {

        isPressed.value = true;
        scale.value = 0.95;
      };

      const handlePressOut = () => {
        scale.value = withSpring(1, { damping: 10, stiffness: 200, mass: 0.5 });
        setTimeout(() => {
          isPressed.value = false;
        }, 250);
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


      const isDisabled = !isBackspace && !isClear && currentValue.length >= maxLength;

      return (
        <AnimatedView
          style={[
            {
              width: keyWidth,
              height: keyHeight,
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
          onTouchStart={(e) => {
            e.stopPropagation();
            if (!isDisabled) {
              handlePressIn();
              onPressProp();
            }
          }}
          onTouchEnd={(e) => {
            e.stopPropagation();
            if (!isDisabled) {
              handlePressOut();
            }
          }}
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
                color: "#DC2626",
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
        </AnimatedView>
      );
    }
  );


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
