import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { View, Modal, Text, TouchableOpacity } from "react-native";
import { useRouter, usePathname } from "expo-router";
import { useAppDispatch } from "../redux/store";
import { clearWorkingOrder } from "../redux/slices/salesSlice";
import { Ionicons } from "@expo/vector-icons";

interface InactivityContextValue {
  registerActivity: () => void;
}

const InactivityContext = createContext<InactivityContextValue>({
  registerActivity: () => {},
});

export const useInactivity = () => useContext(InactivityContext);

export const InactivityProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const pathname = usePathname();

  const [modalVisible, setModalVisible] = useState(false);

  const inactivityTimer = useRef<NodeJS.Timeout | null>(null);
  const modalTimer = useRef<NodeJS.Timeout | null>(null);

  const isPhoneLookup = pathname?.includes("phone-lookup");

  const resetInactivityTimer = () => {
    if (isPhoneLookup) return; // Disable timer on phone-lookup screen
    if (inactivityTimer.current) clearTimeout(inactivityTimer.current);
    inactivityTimer.current = setTimeout(() => setModalVisible(true), 45000); // 45s
  };

  // Register any user interaction
  const registerActivity = () => {
    if (isPhoneLookup) return; // Ignore activity on phone-lookup
    if (modalVisible) {
      setModalVisible(false);
    }
    resetInactivityTimer();
  };

  /* Start timer on mount */
  useEffect(() => {
    resetInactivityTimer();
    return () => {
      if (inactivityTimer.current) clearTimeout(inactivityTimer.current);
      if (modalTimer.current) clearTimeout(modalTimer.current);
    };
  }, [isPhoneLookup]);

  /* Handle modal auto-dismiss after 15s */
  useEffect(() => {
    if (modalVisible) {
      modalTimer.current = setTimeout(() => {
        handleDone();
      }, 15000); // 15s
    } else if (modalTimer.current) {
      clearTimeout(modalTimer.current);
    }
  }, [modalVisible]);

  const handleDone = () => {
    setModalVisible(false);
    dispatch(clearWorkingOrder());
    router.replace("/main/phone-lookup");
  };

  const handleYes = () => {
    setModalVisible(false);
    resetInactivityTimer();
  };

  return (
    <InactivityContext.Provider value={{ registerActivity }}>
      {/* Capture taps anywhere in the app */}
      <View className="flex-1" onTouchStart={registerActivity}>
        {children}
        {modalVisible && (
          <Modal transparent animationType="fade">
            <View className="w-screen h-screen bg-black/50 justify-center items-center">
              <View className="bg-white rounded-xl m-14 max-h-[90%] w-4/5 max-w-sm">
                {/* Header with close icon */}
                <View className="flex-row justify-between items-start p-6 pb-0">
                  <Text className="text-2xl font-semibold text-gray-800">
                    Still there?
                  </Text>
                  <TouchableOpacity onPress={handleYes} className="p-1">
                    <Ionicons name="close" size={24} color="#6B7280" />
                  </TouchableOpacity>
                </View>

                {/* Body */}
                <View className="px-20 py-4">
                  <Text className="text-lg text-gray-700 text-center"></Text>
                </View>

                {/* Action buttons at bottom */}
                <View className="px-6 py-4 border-t border-gray-200 flex-row gap-4">
                  {/* Primary action: Continue (resets timer) */}
                  <TouchableOpacity
                    className="bg-purple-600 active:bg-purple-700 flex-1 rounded-lg py-3 items-center"
                    onPress={handleYes}
                  >
                    <Text className="text-lg font-semibold text-white">
                      Continue
                    </Text>
                  </TouchableOpacity>
                  {/* Secondary action: I'm done */}
                  <TouchableOpacity
                    className="flex-1 rounded-lg py-3 items-center border border-gray-300"
                    onPress={handleDone}
                  >
                    <Text className="text-lg font-semibold text-gray-700">
                      I'm done
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </Modal>
        )}
      </View>
    </InactivityContext.Provider>
  );
};
