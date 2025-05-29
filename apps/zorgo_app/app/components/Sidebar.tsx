import React, { useState, useEffect, useRef } from "react";
import { View, Text, TouchableOpacity, Animated, Easing } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSelector } from "react-redux";
import { RootState } from "../redux/store";
import NetInfo from "@react-native-community/netinfo";
import { pingServer, logoutUser } from "../redux/slices/sessionSlice";
import { useAppDispatch } from "../redux/store";
import { supabase } from "../supabase/supabase";

const menuItems = [
  { id: "sales", label: "Sales" },
  { id: "orders", label: "Orders" },
  { id: "menu", label: "Menu" },
  { id: "settings", label: "Settings" },
];

interface SidebarProps {
  onMenuItemPress?: (itemId: string) => void;
  onActionPress?: (actionId: string) => void;
  initialActiveItem?: string;
}

const Sidebar: React.FC<SidebarProps> = ({
  onMenuItemPress,
  onActionPress,
  initialActiveItem = "orders",
}) => {
  const [activeItem, setActiveItem] = useState<string | null>(
    initialActiveItem,
  );
  const [isWifi, setIsWifi] = useState(false);
  const [isServer, setIsServer] = useState(false);

  const animatedValue = useRef(new Animated.Value(0)).current;
  const [measuredItemHeight, setMeasuredItemHeight] = useState(0);
  const firstItemRef = useRef<typeof TouchableOpacity | null>(null);

  const hasPrinters = useSelector(
    (state: RootState) => state.print.selectedPrinter !== null,
  );
  const allowButtons = useSelector(
    (state: RootState) => state.session.displayMainContent,
  );
  const dispatch = useAppDispatch();

  const serverTapCount = useRef<number>(0);
  const serverResetTimer = useRef<NodeJS.Timeout | null>(null);

  const onServerQuintupleTap = () => {
    forceTokenRefresh();
  };

  const forceTokenRefresh = async () => {
    try {
      console.log("🔄 Forcing token refresh...");
      const { data, error } = await supabase.auth.refreshSession();

      if (error) {
        console.error("❌ Token refresh failed:", error);
        return false;
      }

      console.log("✅ Token refresh successful:", data);
      return true;
    } catch (err) {
      console.error("❌ Token refresh error:", err);
      return false;
    }
  };

  useEffect(() => {
    const activeIndex = menuItems.findIndex((item) => item.id === activeItem);
    if (activeIndex !== -1 && measuredItemHeight > 0) {
      Animated.timing(animatedValue, {
        toValue: activeIndex * measuredItemHeight,
        duration: 300,
        easing: Easing.elastic(0.2),
        useNativeDriver: true,
      }).start();
    }
  }, [activeItem, animatedValue, measuredItemHeight]);

  useEffect(() => {
    NetInfo.fetch().then((state) => {
      setIsWifi(state.isInternetReachable !== false);
    });
    const unsubscribe = NetInfo.addEventListener((state) => {
      setIsWifi(state.isInternetReachable !== false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const ping = () => {
      dispatch(pingServer())
        .unwrap()
        .then((response) => {
          setIsServer(response.return_value === "pong");
        })
        .catch(() => setIsServer(false));
    };
    ping();
    const intervalId = setInterval(ping, 300000);
    return () => clearInterval(intervalId);
  }, [dispatch]);

  const handleMenuPress = (itemId: string) => {
    setActiveItem(itemId);
    router.push(`/main/${itemId}`);
    onMenuItemPress?.(itemId);
  };

  const handleActionPress = (actionId: string) => {
    if (actionId === "server") {
      serverTapCount.current += 1;
      if (serverTapCount.current === 1) {
        serverResetTimer.current = setTimeout(() => {
          serverTapCount.current = 0;
        }, 1000);
      }
      if (serverTapCount.current >= 5) {
        onServerQuintupleTap();
        serverTapCount.current = 0;
        if (serverResetTimer.current) clearTimeout(serverResetTimer.current);
      }
      return;
    }
    onActionPress?.(actionId);
  };

  const bottomActions = [
    {
      id: "printers",
      iconName: hasPrinters
        ? ("print-outline" as any)
        : ("warning-outline" as any),
      color: hasPrinters ? "#c2c2c2" : "red",
    },
    {
      id: "server",
      iconName: isServer
        ? ("server-outline" as any)
        : ("warning-outline" as any),
      color: isServer ? "#c2c2c2" : "red",
    },
    {
      id: "wifi",
      iconName: isWifi ? ("wifi-outline" as any) : ("warning-outline" as any),
      color: isWifi ? "#c2c2c2" : "red",
    },
  ];

  return (
    <View className="flex h-full max-w-64 flex-col justify-between bg-black">
      <View className="w-full">
        <Text className="p-6 mt-4 text-4xl font-extrabold text-white">
          Zorgo
        </Text>

        {allowButtons && (
          <View className="flex w-full flex-col mt-8 relative">
            <Animated.View
              style={{
                position: "absolute",
                width: "100%",
                height: measuredItemHeight > 0 ? measuredItemHeight : 0,
                backgroundColor: "white",
                transform: [{ translateY: animatedValue }],
              }}
            />

            {menuItems.map((item) => (
              <TouchableOpacity
                key={item.id}
                className="w-full rounded-none py-5 px-6"
                onPress={() => handleMenuPress(item.id)}
                onLayout={(event) => {
                  if (item.id === menuItems[0].id && measuredItemHeight === 0) {
                    const { height } = event.nativeEvent.layout;
                    setMeasuredItemHeight(height);
                  }
                }}
              >
                <Text
                  className={`text-left text-2xl font-semibold ${
                    activeItem === item.id ? "text-[#6636bf]" : "text-white"
                  }`}
                >
                  {item.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>

      <View className="w-full flex-row justify-between items-center p-4 pb-6">
        {bottomActions.map((action) => (
          <View key={action.id} className="flex-1 items-center">
            <TouchableOpacity
              className="p-4 rounded-2xl"
              onPress={() => handleActionPress(action.id)}
            >
              <Ionicons name={action.iconName} size={40} color={action.color} />
            </TouchableOpacity>
          </View>
        ))}
      </View>
    </View>
  );
};

export default Sidebar;
