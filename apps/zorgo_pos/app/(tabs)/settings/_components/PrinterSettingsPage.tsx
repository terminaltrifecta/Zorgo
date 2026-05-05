import { useState, useCallback, useEffect } from "react";
import { View, Text, Switch } from "react-native";
import { Printer } from "@zorgo/native/store/PrinterUtils/types";
import { useSharedValue, withSpring, useAnimatedStyle } from "react-native-reanimated";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";
import { Printer as PrinterIcon, NavArrowUp, NavArrowDown } from "iconoir-react-native";
import Animated from "react-native-reanimated";
import usePrinterStore from "@zorgo/native/store/PrinterStore"; // adjust path
import NumericSlider from "./PrinterSettingsPageComponents/NumericSlider";
import Header from "./PrinterSettingsPageComponents/Header";
import PrinterRow from "./PrinterSettingsPageComponents/PrinterRow";


function PrinterGroup({ printers, title }: { printers: Printer[], title: string }) {
  return (
    <View className="w-full bg-darkerBg/50 rounded-xl overflow-hidden">
      <Text className="text-[32px] font-semibold text-white px-4 py-2">
        {title}
      </Text>
      {printers.map((printer) => (
        <PrinterRow key={printer.id} printer={printer} />
      ))}
    </View>
  )

}

export default function PrinterSettingsPage() {
  console.log("printers in store on render:", usePrinterStore.getState().printers.toString());

  const connectedPrinters = usePrinterStore((state) => state.printers.filter((printer) => printer.PrinterConfig.connected));
  const notConnectedPrinters = usePrinterStore((state) => state.printers.filter((printer) => !printer.PrinterConfig.connected));



  return (
    <View>
      <Header />

      <View className="py-4" />


      <PrinterGroup printers={connectedPrinters} title="Connected Printers" />
      <View className="py-4" />

      <PrinterGroup printers={notConnectedPrinters} title="Not Connected" />
    </View>
  )
}