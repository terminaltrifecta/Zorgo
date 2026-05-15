import { View, Text } from "react-native";
import usePrinterStore from "@zorgo/native/store/PrinterStore";
import Header from "./PrinterSettingsPageComponents/Header";
import PrinterRow from "./PrinterSettingsPageComponents/PrinterRow";
import { Printer as PrinterDevice } from "@zorgo/native/store/PrinterUtils/Printer";


// connected or disconnected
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
  const printers = usePrinterStore((state) => Array.from(state.printers.values()));
  const connectedPrinters = printers.filter((printer) => Boolean(printer.info.isConnnected.value));
  const notConnectedPrinters = printers.filter((printer) => !printer.info.isConnnected.value);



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
