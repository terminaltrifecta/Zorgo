import { useRef, useState } from "react";
import { View, Text, TouchableOpacity, Switch, Modal, Pressable } from "react-native";
import { Printer as PrinterIcon } from "iconoir-react-native";
import usePrinterStore from "@zorgo/native/store/PrinterStore";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";
import { ReceiptType } from "@zorgo/universal/schemas";
import type { PrinterInfo } from "@zorgo/universal/interfaces";
import type { Printer as PrinterDevice } from "@zorgo/native/store/PrinterUtils/Printer";
import { openConfirmationModal } from "../../../../components/ModalMounter";
import PrinterConfigSheet from "./components/PrinterConfigSheet";

const RECEIPT_OPTIONS = ReceiptType.options;

function EmptyState({ title, description }: { title: string; description: string }) {
    return (
        <View className="w-full rounded-2xl p-6 flex-row items-center gap-4 bg-white/[2%] border-[1.5px] border-white/10 border-dashed">
            <View className="w-12 h-12 rounded-xl bg-white/5 items-center justify-center">
                <PrinterIcon width={22} height={22} color="rgba(255,255,255,0.2)" strokeWidth={2} />
            </View>
            <View className="flex-1">
                <Text className="text-white/30 text-base font-medium">{title}</Text>
                <Text className="text-white/20 text-sm mt-0.5">{description}</Text>
            </View>
        </View>
    );
}

type Anchor = { top: number; left: number; width: number };

function ReceiptTypeDropdown({
    value,
    onChange,
}: {
    value: string;
    onChange: (v: string) => void;
}) {
    const [open, setOpen] = useState(false);
    const [anchor, setAnchor] = useState<Anchor | null>(null);
    const btnRef = useRef<View>(null);

    function handlePress() {
        btnRef.current?.measure((_fx, _fy, width, height, px, py) => {
            setAnchor({ top: py + height + 4, left: px, width: Math.max(width, 120) });
            setOpen(true);
        });
    }

    return (
        <>
            <View ref={btnRef} collapsable={false}>
                <TouchableOpacity
                    onPress={handlePress}
                    activeOpacity={0.75}
                    className="flex-row items-center gap-2 bg-white/8 border border-white/20 rounded-lg px-3 py-1.5"
                >
                    <Text className="text-white text-sm font-semibold capitalize">{value}</Text>
                    <Text className="text-white/40 text-xs">▼</Text>
                </TouchableOpacity>
            </View>

            <Modal visible={open} transparent animationType="none" statusBarTranslucent onRequestClose={() => setOpen(false)}>
                <Pressable className="absolute inset-0" onPress={() => setOpen(false)} />
                {anchor && (
                    <View
                        className="absolute bg-darkerBg border border-white/15 rounded-xl overflow-hidden"
                        style={{ top: anchor.top, left: anchor.left, minWidth: anchor.width, elevation: 20, shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 10 }}
                    >
                        {RECEIPT_OPTIONS.map((opt, i) => {
                            const selected = value === opt;
                            return (
                                <TouchableOpacity
                                    key={opt}
                                    onPress={() => { onChange(opt); setOpen(false); }}
                                    activeOpacity={0.75}
                                    className={`flex-row items-center justify-between px-4 py-3 gap-4 ${i > 0 ? "border-t border-white/8" : ""}`}
                                >
                                    <Text className={`text-sm font-semibold capitalize ${selected ? "text-white" : "text-white/50"}`}>
                                        {opt}
                                    </Text>
                                    {selected && <Text className="text-zirple-300 text-xs">✓</Text>}
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                )}
            </Modal>
        </>
    );
}

function HeroPrinterCard({
    printer,
    onConfigure,
}: {
    printer: PrinterDevice;
    onConfigure: () => void;
}) {
    const updatePrinter = usePrinterStore((state) => state.updatePrinter);
    const disconnectPrinter = usePrinterStore((state) => state.disconnectPrinter);

    const autoPrint = Boolean(printer.info.acceptsAutoPrint.value);
    const receiptType = String(printer.info.receiptType.value ?? "kitchen");
    const modelName = printer.info.model.value ? String(printer.info.model.value) : null;
    const interfaceType = String(printer.info.interfaceType.value ?? "");
    const meta = [modelName, interfaceType].filter(Boolean).join(" · ");

    function update(key: keyof PrinterInfo, value: PrinterInfo[keyof PrinterInfo]["value"]) {
        updatePrinter(printer.id, { [key]: { value } } as Partial<PrinterInfo>);
    }

    function handleDisconnect() {
        openConfirmationModal({
            header: "Disconnect printer?",
            description: "The printer will be unavailable until reconnected.",
            confirm: {
                handle: () => void disconnectPrinter(printer.id),
                text: "Disconnect",
                variant: "destructive",
                dismissMode: "close",
            },
            reject: { handle: () => {}, text: "Cancel", dismissMode: "close" },
        });
    }

    return (
        <View className="bg-darkerBg border border-white/16 rounded-2xl overflow-hidden">
            {/* Top row */}
            <View className="flex-row items-center gap-4 px-5 py-4">
                <View className="w-12 h-12 rounded-xl bg-white/8 border border-white/10 items-center justify-center">
                    <PrinterIcon width={22} height={22} color="rgba(255,255,255,0.55)" strokeWidth={1.8} />
                </View>
                <View className="flex-1">
                    <Text className="text-white text-lg font-bold">{printer.name}</Text>
                    <View className="flex-row items-center gap-2 mt-1">
                        <View className="flex-row items-center gap-1.5 bg-emerald-500/10 border border-emerald-500/20 rounded-md px-2 py-0.5">
                            <View className="w-2 h-2 rounded-full bg-emerald-400" />
                            <Text className="text-emerald-400 text-xs font-bold">Connected</Text>
                        </View>
                        {meta ? <Text className="text-white/40 text-xs">{meta}</Text> : null}
                    </View>
                </View>
                <View className="flex-row gap-2">
                    <AnimatedButton
                        onPress={onConfigure}
                        className="rounded-xl px-4 py-2"
                        innerStyle={{ backgroundColor: "rgba(255,255,255,0.07)", borderWidth: 1.5, borderColor: "rgba(255,255,255,0.18)" }}
                    >
                        <Text className="text-white text-sm font-bold">Configure</Text>
                    </AnimatedButton>
                    <AnimatedButton
                        onPress={handleDisconnect}
                        className="rounded-xl px-4 py-2"
                        innerStyle={{ backgroundColor: "rgba(248,113,113,0.10)", borderWidth: 1.5, borderColor: "rgba(248,113,113,0.28)" }}
                    >
                        <Text className="text-red-400 text-sm font-bold">Disconnect</Text>
                    </AnimatedButton>
                </View>
            </View>

            {/* Quick strip */}
            <View className="flex-row border-t border-white/10 bg-white/[0.015]">
                <View className="flex-1 flex-row items-center justify-between px-5 py-3 border-r border-white/10">
                    <Text className="text-white text-sm font-semibold">Auto Print</Text>
                    <Switch
                        value={autoPrint}
                        onValueChange={(v) => update("acceptsAutoPrint", v)}
                        trackColor={{ false: "rgba(255,255,255,0.18)", true: "rgba(196,181,253,0.55)" }}
                        thumbColor={autoPrint ? "rgb(167,139,250)" : "rgb(229,229,229)"}
                    />
                </View>
                <View className="flex-1 flex-row items-center justify-between px-5 py-3">
                    <Text className="text-white text-sm font-semibold">Receipt Type</Text>
                    <ReceiptTypeDropdown
                        value={receiptType}
                        onChange={(v) => update("receiptType", v)}
                    />
                </View>
            </View>
        </View>
    );
}

function AvailablePrinterRow({ printer }: { printer: PrinterDevice }) {
    const connectPrinter = usePrinterStore((state) => state.connectPrinter);
    const interfaceType = String(printer.info.interfaceType.value ?? "");

    return (
        <TouchableOpacity
            onPress={() => void connectPrinter(printer.id)}
            activeOpacity={0.75}
            className="w-full flex-row items-center gap-4 px-5 py-4 border-t-2 border-white/10"
        >
            <View className="w-11 h-11 rounded-full bg-white/6 items-center justify-center">
                <PrinterIcon width={20} height={20} color="rgba(255,255,255,0.3)" strokeWidth={2} />
            </View>
            <View className="flex-1">
                <Text className="text-white text-base font-semibold">{printer.name}</Text>
                {interfaceType ? <Text className="text-white/40 text-sm mt-0.5">{interfaceType}</Text> : null}
            </View>
            <View className="px-4 py-2 rounded-lg bg-primary">
                <Text className="text-primaryText font-bold text-sm">Connect</Text>
            </View>
        </TouchableOpacity>
    );
}

export default function PrinterSettingsPage() {
    const discoverPrinters = usePrinterStore((state) => state.discoverPrinters);
    const printers = usePrinterStore((state) => Array.from(state.printers.values()));
    const [configuringPrinter, setConfiguringPrinter] = useState<PrinterDevice | null>(null);

    const connectedPrinters = printers.filter((p) => Boolean(p.info.isConnnected.value));
    const availablePrinters = printers.filter((p) => !p.info.isConnnected.value);

    return (
        <View className="flex-1 gap-5 p-5">
            {/* Header */}
            <View className="w-full flex-row items-start justify-between gap-4">
                <View className="flex-1 justify-center">
                    <Text className="text-white text-4xl font-semibold">Printers</Text>
                    <Text className="text-white/50 text-lg mt-1">Manage printer connections and settings</Text>
                </View>
                <TouchableOpacity
                    onPress={() => void discoverPrinters()}
                    activeOpacity={0.75}
                    className="rounded-xl px-4 py-3 items-center justify-center mt-1 bg-white/8 border-2 border-white/20"
                >
                    <Text className="text-white font-bold">Discover</Text>
                </TouchableOpacity>
            </View>

            {/* Connected */}
            <View className="gap-3">
                {connectedPrinters.length === 0 ? (
                    <EmptyState
                        title="No printers connected"
                        description="Connect a printer from the list below, or tap Discover to search your network."
                    />
                ) : (
                    connectedPrinters.map((printer) => (
                        <HeroPrinterCard
                            key={printer.id}
                            printer={printer}
                            onConfigure={() => setConfiguringPrinter(printer)}
                        />
                    ))
                )}
            </View>

            {/* Available */}
            <View className="gap-3">
                <View className="w-full bg-darkerBg rounded-2xl overflow-hidden border-2 border-white/10" style={{ elevation: 10 }}>
                    <View className="p-5 bg-lighterBg">
                        <Text className="text-white text-xl font-semibold">Available Printers</Text>
                        <Text className="text-white/50 text-sm mt-0.5">
                            {availablePrinters.length} {availablePrinters.length === 1 ? "printer" : "printers"} found
                        </Text>
                    </View>
                    {availablePrinters.length === 0 ? (
                        <View className="px-5 py-6 border-t-2 border-white/10">
                            <Text className="text-white/30 text-base">No printers found. Tap "Discover" to search your network.</Text>
                        </View>
                    ) : (
                        availablePrinters.map((printer) => (
                            <AvailablePrinterRow key={printer.id} printer={printer} />
                        ))
                    )}
                </View>
            </View>

            {configuringPrinter && (
                <PrinterConfigSheet
                    printer={configuringPrinter}
                    visible
                    onClose={() => setConfiguringPrinter(null)}
                />
            )}
        </View>
    );
}
