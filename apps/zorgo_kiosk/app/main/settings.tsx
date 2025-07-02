"use client";

import React, { useState, useEffect } from "react";
import {
  View,
  TouchableOpacity,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Alert,
  Text,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons, MaterialIcons } from "@expo/vector-icons";
import { useAppSelector, useAppDispatch } from "../redux/store";
import type { RootState } from "../redux/store";
import {
  enableInterfacesThunk,
  discoverPrintersThunk,
  selectPrinterThunk,
  clearPrinters,
  clearErrors as clearPrintErrors,
  setPrinterWidth,
  setPixelWidth,
  setTextSize,
  setLineSpacing,
} from "../redux/slices/printSlice";
import { logoutUser } from "../redux/slices/sessionSlice";
import { InterfaceType } from "react-native-star-io10";
import { Printer } from "../interfaces";
import { useRouter } from "expo-router";
import Slider from "@react-native-community/slider";

const TEXT_SIZES_SLIDER = [
  "text-lg",
  "text-xl",
  "text-2xl",
  "text-3xl",
  "text-4xl",
];
const LINE_SPACINGS_SLIDER = ["0", "1", "2", "3", "4", "6", "8"];

export default function KioskSettingsScreen() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const [isDiscovering, setIsDiscovering] = useState(false);

  const {
    availablePrinters,
    selectedPrinter,
    printerWidth,
    pixelWidth,
    textSize,
    lineSpacing,
    printerError,
  } = useAppSelector((state: RootState) => state.print);

  const { AvailableLocations, SelectedLocation } = useAppSelector(
    (state: RootState) => state.restaurant
  );

  const currentUser = useAppSelector(
    (state: RootState) => state.session.currentSession?.user
  );

  const [localPrinterWidth, setLocalPrinterWidth] = useState(
    printerWidth?.toString() || "384"
  );
  const [localPixelWidth, setLocalPixelWidth] = useState(
    pixelWidth?.toString() || "384"
  );

  const [textSizeIndex, setTextSizeIndex] = useState(() => {
    const index = TEXT_SIZES_SLIDER.indexOf(textSize || "text-3xl");
    return index >= 0 ? index : 3;
  });

  const [lineSpacingIndex, setLineSpacingIndex] = useState(() => {
    const index = LINE_SPACINGS_SLIDER.indexOf(lineSpacing || "2");
    return index >= 0 ? index : 2;
  });

  useEffect(() => {
    setLocalPrinterWidth(printerWidth?.toString() || "384");
    setLocalPixelWidth(pixelWidth?.toString() || "384");

    const newTextSizeIndex = TEXT_SIZES_SLIDER.indexOf(textSize || "text-3xl");
    setTextSizeIndex(newTextSizeIndex >= 0 ? newTextSizeIndex : 3);

    const newLineSpacingIndex = LINE_SPACINGS_SLIDER.indexOf(
      lineSpacing || "2"
    );
    setLineSpacingIndex(newLineSpacingIndex >= 0 ? newLineSpacingIndex : 2);
  }, [printerWidth, pixelWidth, textSize, lineSpacing]);

  useEffect(() => {
    if (printerError) {
      Alert.alert("Printer Error", printerError);
      dispatch(clearPrintErrors());
    }
  }, [printerError, dispatch]);

  const handleDiscoverPrinters = async () => {
    setIsDiscovering(true);
    dispatch(clearPrintErrors());
    dispatch(clearPrinters());
    try {
      await dispatch(enableInterfacesThunk()).unwrap();
      await dispatch(discoverPrintersThunk({ timeout: 7000 })).unwrap();
    } catch (e: any) {
      console.error("Kiosk Settings: Printer discovery failed", e);
      Alert.alert(
        "Discovery Failed",
        e.message || "Could not find printers. Check Bluetooth/network."
      );
    } finally {
      setIsDiscovering(false);
    }
  };

  const handleSelectPrinter = async (printer: Printer) => {
    if (selectedPrinter?.id === printer.id) return;
    try {
      await dispatch(selectPrinterThunk(printer.id)).unwrap();
      Alert.alert(
        "Printer Selected",
        `Successfully connected to ${printer.name || printer.id}.`
      );
    } catch (e: any) {
      console.error("Kiosk Settings: Select printer failed", e);
      Alert.alert(
        "Selection Failed",
        e.message || "Could not select this printer."
      );
    }
  };

  const handleLogout = async () => {
    await dispatch(logoutUser());
  };

  const handleChangeLocation = () => {
    router.push({
      pathname: "/authPages/locationSelect",
      params: { from: "settings" },
    });
  };

  const handlePrinterWidthChange = (value: string) => {
    setLocalPrinterWidth(value);
    const numValue = parseInt(value, 10);
    if (!isNaN(numValue) && numValue > 0) {
      dispatch(setPrinterWidth(numValue));
    } else if (value === "") {
      // dispatch(setPrinterWidth(0)); // Or some default / invalid state
    }
  };

  const handlePixelWidthChange = (value: string) => {
    setLocalPixelWidth(value);
    const numValue = parseInt(value, 10);
    if (!isNaN(numValue) && numValue > 0) {
      dispatch(setPixelWidth(numValue));
    } else if (value === "") {
      // dispatch(setPixelWidth(0));
    }
  };

  const handleTextSizeChange = (index: number) => {
    setTextSizeIndex(index);
    dispatch(setTextSize(TEXT_SIZES_SLIDER[index]));
  };

  const handleLineSpacingChange = (index: number) => {
    setLineSpacingIndex(index);
    dispatch(setLineSpacing(LINE_SPACINGS_SLIDER[index]));
  };

  const AppHeader = () => (
    <View className="bg-[#7B3FF2] py-4 shadow-md flex-row items-center justify-between px-4">
      <TouchableOpacity onPress={() => router.back()} className="p-2">
        <Ionicons name="arrow-back" size={28} color="white" />
      </TouchableOpacity>
      <Text className="text-white font-bold text-2xl">Settings</Text>
      <View className="w-10" />
    </View>
  );

  return (
    <SafeAreaView className="flex-1 bg-gray-50">
      <AppHeader />
      <ScrollView
        className="p-4"
        showsVerticalScrollIndicator={false}
        contentContainerClassName="pb-8 gap-4"
      >
        <View className="gap-3">
          <Text className="text-xl font-semibold text-gray-800">
            User Settings
          </Text>
          {currentUser && (
            <View className="bg-white p-4 rounded-lg shadow-sm border border-gray-200">
              <Text className="text-sm text-gray-600">Logged in as:</Text>
              <Text className="text-base text-gray-800 font-medium mt-1">
                {currentUser.email || "N/A"}
              </Text>
              <Text
                className="text-xs text-gray-400 font-mono mt-1"
                numberOfLines={1}
                ellipsizeMode="middle"
              >
                User ID: {currentUser.id || "N/A"}
              </Text>
            </View>
          )}
          <TouchableOpacity
            onPress={handleLogout}
            className="flex-row items-center justify-center py-3 rounded-xl bg-[#7B3FF2] shadow-sm active:bg-[#6A2FF0]"
            activeOpacity={0.8}
          >
            <Ionicons
              name="log-out-outline"
              size={20}
              color="#FFF"
              style={{ marginRight: 8 }}
            />
            <Text className="text-white font-semibold text-base">Logout</Text>
          </TouchableOpacity>
        </View>

        <View className="gap-3">
          <Text className="text-xl font-semibold text-gray-800">
            Location Settings
          </Text>
          {SelectedLocation && (
            <View className="bg-white p-4 rounded-lg shadow-sm border border-gray-200">
              <Text className="text-sm text-gray-600">Current location:</Text>
              <Text className="text-base text-gray-800 font-medium mt-1">
                {SelectedLocation.location_name || "N/A"}
              </Text>
              <Text
                className="text-xs text-gray-400 font-mono mt-1"
                numberOfLines={1}
                ellipsizeMode="middle"
              >
                Location ID: {SelectedLocation.location_id || "N/A"}
              </Text>
            </View>
          )}
          {AvailableLocations && AvailableLocations.length > 1 && (
            <TouchableOpacity
              onPress={handleChangeLocation}
              className="flex-row items-center justify-center py-3 rounded-xl bg-[#7B3FF2] shadow-sm active:bg-[#6A2FF0]"
              activeOpacity={0.8}
            >
              <Ionicons
                name="location-outline"
                size={20}
                color="#FFF"
                style={{ marginRight: 8 }}
              />
              <Text className="text-white font-semibold text-base">
                Change Location
              </Text>
            </TouchableOpacity>
          )}
        </View>

        <View className="gap-3">
          <Text className="text-xl font-semibold text-gray-800">
            Printer Configuration
          </Text>
          <TouchableOpacity
            onPress={handleDiscoverPrinters}
            className="flex-row items-center justify-center py-3 rounded-xl bg-[#7B3FF2] shadow-sm active:bg-[#6A2FF0]"
            disabled={isDiscovering}
            activeOpacity={0.8}
          >
            {isDiscovering ? (
              <>
                <ActivityIndicator
                  size="small"
                  color="#fff"
                  style={{ marginRight: 8 }}
                />
                <Text className="text-white font-semibold text-base">
                  Searching...
                </Text>
              </>
            ) : (
              <>
                <Ionicons
                  name="refresh-outline"
                  size={20}
                  color="#FFF"
                  style={{ marginRight: 8 }}
                />
                <Text className="text-white font-semibold text-base">
                  Discover Printers
                </Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {availablePrinters.length === 0 && !isDiscovering && (
          <Text className="text-center text-neutral-500 py-3">
            No printers found. Tap discover to search.
          </Text>
        )}

        {availablePrinters.length > 0 && (
          <View className="mt-0 gap-3">
            <Text className="text-base font-semibold text-gray-800">
              Discovered Printers
            </Text>
            {availablePrinters.map((printer) => {
              const isSelected = selectedPrinter?.id === printer.id;
              let IconProvider: React.ComponentType<any> = Ionicons;
              let iconName: string = "help-circle-outline";
              switch (printer.interfaceType) {
                case InterfaceType.Lan:
                  iconName = "wifi";
                  break;
                case InterfaceType.Bluetooth:
                  iconName = "bluetooth";
                  break;
                case InterfaceType.Usb:
                  IconProvider = MaterialIcons;
                  iconName = "usb";
                  break;
              }

              return (
                <TouchableOpacity
                  key={printer.id}
                  onPress={() => handleSelectPrinter(printer)}
                  className={`p-4 rounded-xl bg-white border ${
                    isSelected ? "border-[#7B3FF2] border-2" : "border-gray-200"
                  } shadow-sm`}
                  activeOpacity={0.7}
                >
                  <View className="flex-row items-center justify-between">
                    <View className="flex-row items-center flex-1">
                      <View className="w-10 h-10 rounded-full bg-[#F0E6FF] items-center justify-center mr-3">
                        {printer.interfaceType === InterfaceType.Usb ? (
                          <MaterialIcons name="usb" size={18} color="#7B3FF2" />
                        ) : (
                          <Ionicons
                            name={iconName as any}
                            size={18}
                            color="#7B3FF2"
                          />
                        )}
                      </View>
                      <View className="flex-1">
                        <Text
                          className="font-semibold text-gray-800"
                          numberOfLines={1}
                        >
                          {printer.name || printer.id}
                        </Text>
                        <Text className="text-xs text-gray-500">
                          {printer.interfaceType.toUpperCase()} Connection{" "}
                          {printer.id && `(${printer.id})`}
                        </Text>
                      </View>
                    </View>
                    <View
                      className={`px-3 py-1 rounded-full ${isSelected ? "bg-[#7B3FF2]" : "bg-gray-200"}`}
                    >
                      <Text
                        className={`font-medium text-sm ${isSelected ? "text-white" : "text-gray-700"}`}
                      >
                        {isSelected ? "Selected" : "Select"}
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {selectedPrinter && (
          <View className="gap-3 mt-1">
            <Text className="text-xl font-semibold text-gray-800">
              Print Output
            </Text>
            <View className="gap-3">
              <Text className="text-xl font-semibold text-gray-800 pt-4">
                Print Output Settings
              </Text>

              {/* Printer Width (Dots) */}
              <View className="gap-1 mt-2">
                <Text className="text-base font-medium text-gray-700 ml-1">
                  Printer Width (Dots)
                </Text>
                <View className="bg-white border border-gray-300 rounded-xl overflow-hidden shadow-sm">
                  <TextInput
                    keyboardType="numeric"
                    value={localPrinterWidth}
                    onChangeText={handlePrinterWidthChange}
                    className="w-full p-3 text-gray-800 text-base"
                    placeholder="e.g., 576 (for 80mm)"
                    placeholderTextColor="#9CA3AF"
                  />
                </View>
              </View>

              {/* Printer Pixel Width */}
              <View className="gap-1 mt-2">
                <Text className="text-base font-medium text-gray-700 ml-1">
                  Image Pixel Width (for printing images)
                </Text>
                <View className="bg-white border border-gray-300 rounded-xl overflow-hidden shadow-sm">
                  <TextInput
                    keyboardType="numeric"
                    value={localPixelWidth}
                    onChangeText={handlePixelWidthChange}
                    className="w-full p-3 text-gray-800 text-base"
                    placeholder="e.g., 384 (for 58mm)"
                    placeholderTextColor="#9CA3AF"
                  />
                </View>
              </View>

              {/* Text Size */}
              <View className="gap-1 mt-3">
                <Text className="text-base font-medium text-gray-700 ml-1">
                  Text Size:{" "}
                  <Text className="font-bold">
                    {TEXT_SIZES_SLIDER[textSizeIndex]}
                  </Text>
                </Text>
                <Slider
                  style={{ width: "100%", height: 40 }}
                  minimumValue={0}
                  maximumValue={TEXT_SIZES_SLIDER.length - 1}
                  step={1}
                  value={textSizeIndex}
                  onValueChange={handleTextSizeChange}
                  minimumTrackTintColor="#7B3FF2"
                  maximumTrackTintColor="#D1D5DB"
                  thumbTintColor="#7B3FF2"
                />
              </View>

              {/* Line Spacing */}
              <View className="gap-1 mt-3">
                <Text className="text-base font-medium text-gray-700 ml-1">
                  Line Spacing:{" "}
                  <Text className="font-bold">
                    {LINE_SPACINGS_SLIDER[lineSpacingIndex]}
                  </Text>{" "}
                  (numeric value for print command)
                </Text>
                <Slider
                  style={{ width: "100%", height: 40 }}
                  minimumValue={0}
                  maximumValue={LINE_SPACINGS_SLIDER.length - 1}
                  step={1}
                  value={lineSpacingIndex}
                  onValueChange={handleLineSpacingChange}
                  minimumTrackTintColor="#7B3FF2"
                  maximumTrackTintColor="#D1D5DB"
                  thumbTintColor="#7B3FF2"
                />
              </View>
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
