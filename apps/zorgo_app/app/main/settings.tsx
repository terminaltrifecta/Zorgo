"use client";

import { useState } from "react";
import {
  View,
  TouchableOpacity,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons, MaterialIcons } from "@expo/vector-icons";
import { useAppSelector, useAppDispatch } from "@/app/redux/store";
import type { RootState } from "../redux/store";
import {
  enableInterfacesThunk,
  discoverPrintersThunk,
  selectPrinterThunk,
  clearPrinters,
  clearErrors,
  setPrinterWidth,
  setPixelWidth,
  setTextSize,
  setLineSpacing,
} from "../redux/slices/printSlice";
import { logoutUser } from "../redux/slices/sessionSlice";
import { InterfaceType } from "react-native-star-io10";
import { Text } from "react-native";
import Slider from "@react-native-community/slider";
import { TemplateSelector } from "../components/TemplateSelector";
import { ReceiptPreview } from "../components/ReceiptPreview";

export default function SettingsScreen() {
  const dispatch = useAppDispatch();
  const [printerSearching, setPrinterSearching] = useState(false);

  const {
    availablePrinters,
    selectedPrinter,
    printerWidth,
    pixelWidth,
    textSize,
    lineSpacing,
  } = useAppSelector((state: RootState) => state.print);

  const textSizes = ["text-lg", "text-xl", "text-2xl", "text-3xl", "text-4xl"];
  const lineSpacings = ["gap-1", "gap-2", "gap-4", "gap-6", "gap-8", "gap-16"];

  const [textSizeIndex, setTextSizeIndex] = useState(() => {
    const index = textSizes.indexOf(textSize || "text-3xl");
    return index >= 0 ? index : 0;
  });

  const [lineSpaceIndex, setLineSpaceIndex] = useState(() => {
    const index = lineSpacings.indexOf(lineSpacing || "gap-2");
    return index >= 0 ? index : 0;
  });

  const handleTextSizeChange = (index: number) => {
    setTextSizeIndex(index);
    dispatch(setTextSize(textSizes[index]));
  };

  const handleLineSpacingChange = (index: number) => {
    setLineSpaceIndex(index);
    dispatch(setLineSpacing(lineSpacings[index]));
  };

  const handlePrinterDiscovery = async () => {
    setPrinterSearching(true);
    dispatch(clearErrors());
    dispatch(clearPrinters());
    try {
      await dispatch(enableInterfacesThunk()).unwrap();
      // Increased timeout to 15 seconds for USB discovery on iOS
      await dispatch(discoverPrintersThunk({ timeout: 15000 })).unwrap();
    } catch (e) {
      console.error("Printer discovery failed", e);
    } finally {
      setPrinterSearching(false);
    }
  };

  const handlePrinterSelect = async (printerId: string) => {
    try {
      await dispatch(selectPrinterThunk(printerId)).unwrap();
    } catch (e) {
      console.error("Select printer failed", e);
    }
  };

  function handlePrinterWidthChange(value: string) {
    const parsedValue = Number.parseInt(value);
    if (!isNaN(parsedValue)) {
      dispatch(setPrinterWidth(parsedValue));
    }
  }

  function handlePixelWidthChange(value: string) {
    const parsedValue = Number.parseInt(value);
    if (!isNaN(parsedValue)) {
      dispatch(setPixelWidth(parsedValue));
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-gray-50">
      <View className="bg-[#7B3FF2] py-6">
        <Text className="text-white font-bold text-2xl text-center">
          Settings
        </Text>
      </View>

      <ScrollView
        className="p-4"
        showsVerticalScrollIndicator={false}
        contentContainerClassName="pb-8 gap-4"
      >
        {/* User Settings Section */}
        <View className="gap-3">
          <Text className="text-xl font-semibold text-gray-800">
            User Settings
          </Text>
          <TouchableOpacity
            onPress={() => {
              dispatch(logoutUser());
            }}
            className="flex flex-row items-center justify-center py-3 rounded-xl bg-[#7B3FF2] shadow-sm"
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

        {/* Receipt Template Section */}
        <View className="gap-3">
          <Text className="text-xl font-semibold text-gray-800">
            Receipt Templates
          </Text>
          <TemplateSelector />
          <ReceiptPreview />
        </View>
        {/* Printer Settings Section */}
        <TouchableOpacity
          onPress={handlePrinterDiscovery}
          className="flex flex-row items-center justify-center py-3 rounded-xl bg-[#7B3FF2] shadow-sm "
          disabled={printerSearching}
          activeOpacity={0.8}
        >
          {printerSearching ? (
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
        {availablePrinters.length > 0 && (
          <View className="mt-4 gap-3">
            <Text className="text-base font-semibold text-gray-800">
              Discovered Printers
            </Text>
            {availablePrinters.map((printer) => {
              const isSelected = selectedPrinter?.id === printer.id;
              return (
                <TouchableOpacity
                  key={printer.id}
                  onPress={() => handlePrinterSelect(printer.id)}
                  className={`p-4 rounded-xl bg-white border ${
                    isSelected ? "border-[#7B3FF2] border-2" : "border-gray-200"
                  } shadow-sm`}
                  activeOpacity={0.7}
                >
                  <View className="flex-row items-center justify-between">
                    <View className="flex-row items-center flex-1">
                      <View className="w-10 h-10 rounded-full bg-[#F0E6FF] items-center justify-center mr-3">
                        {printer.interfaceType === InterfaceType.Lan && (
                          <Ionicons name="wifi" size={18} color="#7B3FF2" />
                        )}
                        {printer.interfaceType === InterfaceType.Bluetooth && (
                          <Ionicons
                            name="bluetooth"
                            size={18}
                            color="#7B3FF2"
                          />
                        )}
                        {printer.interfaceType === InterfaceType.Usb && (
                          <MaterialIcons name="usb" size={18} color="#7B3FF2" />
                        )}
                      </View>
                      <View className="flex-1">
                        <Text
                          className="font-semibold text-gray-800"
                          numberOfLines={1}
                        >
                          {printer.name}
                        </Text>
                        <Text className="text-xs text-gray-500">
                          {printer.interfaceType.toUpperCase()} Connection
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
        {/* Printer Width and Pixel Width Inputs */}
        <View className="grid grid-cols-2 gap-4">
          <View className="gap-1">
            <Text className="text-lg font-semibold text-black">
              Printer Width (Dots)
            </Text>
            <View className=" bg-white border-[3px] border-purple-500 rounded-xl overflow-hidden shadow-sm">
              <TextInput
                keyboardType="numeric"
                value={printerWidth.toString()}
                onChangeText={handlePrinterWidthChange}
                className="w-full p-4 text-gray-800"
                placeholder="e.g., 576"
                underlineColorAndroid="transparent"
              />
            </View>
          </View>

          <View className="gap-1">
            <Text className="text-lg font-semibold text-black">
              Printer Width (Pixels)
            </Text>
            <View className=" bg-white border-[3px] border-purple-500 rounded-xl overflow-hidden shadow-sm">
              <TextInput
                keyboardType="numeric"
                value={pixelWidth.toString()}
                onChangeText={handlePixelWidthChange}
                className="w-full p-4 text-gray-800"
                placeholder="e.g., 384"
                underlineColorAndroid="transparent"
              />
            </View>
          </View>
        </View>
        {/* Text Size Slider */}
        <View className="gap-1">
          <Text className="text-lg font-semibold">Text Size</Text>
          <View className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm p-4">
            <View className="space-y-2">
              <View className="flex-row justify-between px-1">
                {textSizes.map((sizeLabel) => (
                  <Text key={sizeLabel} className="">
                    {sizeLabel.replace("text-", "")}
                  </Text>
                ))}
              </View>
              {Platform.OS === "web" ? (
                <input
                  type="range"
                  min={0}
                  max={textSizes.length - 1}
                  value={textSizeIndex}
                  onChange={(e) =>
                    handleTextSizeChange(Number.parseInt(e.target.value))
                  }
                  className="w-full h-2 bg-purple-200 rounded-lg appearance-none cursor-pointer accent-[#7B3FF2]"
                />
              ) : (
                <Slider
                  style={{ width: "100%", height: 40 }}
                  minimumValue={0}
                  maximumValue={textSizes.length - 1}
                  step={1}
                  value={textSizeIndex}
                  onValueChange={(value) => handleTextSizeChange(value)}
                  minimumTrackTintColor="#7B3FF2"
                  maximumTrackTintColor="#D1C4E9"
                  thumbTintColor="#7B3FF2"
                />
              )}
              <Text className="text-center p-1">
                Selected Size: {textSizes[textSizeIndex]}
              </Text>
            </View>
          </View>
        </View>
        {/* Spacing Slider */}
        <View className="gap-1">
          <Text className="text-lg font-semibold">Line Gap</Text>
          <View className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm p-4">
            <View className="space-y-2">
              <View className="flex-row justify-between px-1">
                {lineSpacings.map((spaceLabel) => (
                  <Text key={spaceLabel} className="text-xs">
                    {spaceLabel.replace("text-", "")}
                  </Text>
                ))}
              </View>
              {Platform.OS === "web" ? (
                <input
                  type="range"
                  min={0}
                  max={lineSpacings.length - 1}
                  value={lineSpaceIndex}
                  onChange={(e) =>
                    handleLineSpacingChange(Number.parseInt(e.target.value))
                  }
                  className="w-full h-2 bg-purple-200 rounded-lg appearance-none cursor-pointer accent-[#7B3FF2]"
                />
              ) : (
                <Slider
                  style={{ width: "100%", height: 40 }}
                  minimumValue={0}
                  maximumValue={lineSpacings.length - 1}
                  step={1}
                  value={lineSpaceIndex}
                  onValueChange={(value) => handleLineSpacingChange(value)}
                  minimumTrackTintColor="#7B3FF2"
                  maximumTrackTintColor="#D1C4E9"
                  thumbTintColor="#7B3FF2"
                />
              )}
              <Text className="text-center p-1">
                Selected Spacing: {lineSpacings[lineSpaceIndex]}
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
