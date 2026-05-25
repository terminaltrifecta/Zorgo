import { View, Text } from "react-native";
import usePrinterStore from "@zorgo/native/store/PrinterStore";
import Header from "./PrinterSettingsPageComponents/Header";
import PrinterRow from "./PrinterSettingsPageComponents/PrinterRow";
import { Printer as PrinterDevice } from "@zorgo/native/store/PrinterUtils/Printer";


// connected or disconnected
function PrinterGroup({ printers, title }: { printers: PrinterDevice[], title: string }) {
    return (
        <View
            className="w-full bg-darkerBg rounded-2xl overflow-hidden border-2 border-[rgba(255,255,255,0.25)]"
            style={{ elevation: 10 }}
        >
            <View className="p-5 bg-lighterBg">
                <Text className="text-2xl font-semibold text-white">
                    {title}
                </Text>
                <Text className="text-white/60 text-base">
                    {printers.length} {printers.length === 1 ? "printer" : "printers"}
                </Text>
            </View>
            {printers.map((printer) => (
                <PrinterRow key={printer.id} printer={printer} />
            ))}
            {printers.length === 0 ? (
                <View className="px-5 py-6 border-t-2 border-[rgba(255,255,255,0.1)]">
                    <Text className="text-white/60 text-base">
                        No printers in this group.
                    </Text>
                </View>
            ) : null}
        </View>
    )

}

export default function PrinterSettingsPage() {
    const printers = usePrinterStore((state) => Array.from(state.printers.values()));
    const connectedPrinters = printers.filter((printer) => Boolean(printer.info.isConnnected.value));
    const notConnectedPrinters = printers.filter((printer) => !printer.info.isConnnected.value);



    return (
        <View className="flex-1 gap-5 p-5">
            <Header />
            <PrinterGroup printers={connectedPrinters} title="Connected Printers" />
            <PrinterGroup printers={notConnectedPrinters} title="Not Connected" />
        </View>
    )
}
