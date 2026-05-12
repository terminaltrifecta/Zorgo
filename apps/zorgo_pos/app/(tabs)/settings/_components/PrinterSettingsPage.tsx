import { useState, useCallback, useEffect } from "react";
import { View, Text, Switch } from "react-native";
import { Printer } from "@zorgo/universal/interfaces";
import { useSharedValue, withSpring, useAnimatedStyle } from "react-native-reanimated";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";
import { Printer as PrinterIcon, NavArrowUp, NavArrowDown } from "iconoir-react-native";
import Animated from "react-native-reanimated";
import usePrinterStore from "@zorgo/native/store/PrinterStore"; // adjust path
import NumericSlider from "./PrinterSettingsPageComponents/NumericSlider";
import Header from "./PrinterSettingsPageComponents/Header";
import PrinterRow from "./PrinterSettingsPageComponents/PrinterRow";
import { Printer as PrinterDevice } from "@zorgo/native/store/PrinterUtils/Printer";


function PrinterGroup({ printers, title }: { printers: PrinterDevice[], title: string }) {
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


  const connectedPrinters = Array.from(usePrinterStore.getState().printers.values()).filter((printer) => printer.info.isConnnected);
  const notConnectedPrinters = Array.from(usePrinterStore.getState().printers.values()).filter((printer) => !printer.info.isConnnected);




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