import { useState, useMemo } from "react";
import { View, Text, Modal, Pressable, Switch, ScrollView, TouchableOpacity } from "react-native";
import { NavArrowUp, NavArrowDown, Xmark } from "iconoir-react-native";
import { MenuStore } from "@zorgo/universal";
import { ReceiptType } from "@zorgo/universal/schemas";
import type { PrinterInfo } from "@zorgo/universal/interfaces";
import type { Printer as PrinterDevice } from "@zorgo/native/store/PrinterUtils/Printer";
import { createDefaultPrinterInfo } from "@zorgo/native/store/PrinterUtils/Printer";
import usePrinterStore from "@zorgo/native/store/PrinterStore";
import NumericSlider from "./NumericSlider";

const RECEIPT_OPTIONS = ReceiptType.options;

function SectionLabel({ children }: { children: string }) {
    return (
        <Text className="text-xs font-bold tracking-widest uppercase text-white/40 mb-2">
            {children}
        </Text>
    );
}

function SettingsCard({ children }: { children: React.ReactNode }) {
    return (
        <View className="bg-lighterBg rounded-2xl border border-white/10 overflow-hidden">
            {children}
        </View>
    );
}

function Divider() {
    return <View className="border-t border-white/10" />;
}

export default function PrinterConfigSheet({
    printer,
    visible,
    onClose,
}: {
    printer: PrinterDevice;
    visible: boolean;
    onClose: () => void;
}) {
    const [advancedOpen, setAdvancedOpen] = useState(false);
    const updatePrinter = usePrinterStore((state) => state.updatePrinter);
    const categories = MenuStore((state) => state.categories);

    const modelName = printer.info.model.value ? String(printer.info.model.value) : null;
    const defaults = useMemo(() => createDefaultPrinterInfo(modelName ?? undefined), [modelName]);

    function update(key: keyof PrinterInfo, value: PrinterInfo[keyof PrinterInfo]["value"]) {
        updatePrinter(printer.id, { [key]: { value } } as Partial<PrinterInfo>);
    }

    const autoPrint = Boolean(printer.info.acceptsAutoPrint.value);
    const receiptType = String(printer.info.receiptType.value ?? "kitchen");
    const selectedCategoryIds = (printer.info.acceptedCategoryIds.value as number[]) ?? [];

    function toggleCategory(id: number) {
        const next = selectedCategoryIds.includes(id)
            ? selectedCategoryIds.filter((c) => c !== id)
            : [...selectedCategoryIds, id];
        update("acceptedCategoryIds", next);
    }

    const dpi = printer.info.dpi;
    const verticalScale = printer.info.verticalScale;
    const threshold = printer.info.threshold;
    const dithering = Boolean(printer.info.effectDiffussion.value);

    const subtitle = [modelName, String(printer.info.interfaceType.value ?? "")]
        .filter(Boolean)
        .join(" · ");

    return (
        <Modal
            visible={visible}
            transparent
            animationType="slide"
            onRequestClose={onClose}
            statusBarTranslucent
        >
            <View className="flex-1 justify-end bg-black/60">
                <Pressable className="absolute inset-0" onPress={onClose} />

                <View className="bg-darkerBg border border-white/10 rounded-t-3xl max-h-[85%]">
                    {/* Handle */}
                    <View className="items-center pt-3 pb-1">
                        <View className="w-10 h-1 rounded-full bg-white/20" />
                    </View>

                    {/* Header */}
                    <View className="flex-row items-center justify-between px-6 py-4">
                        <View className="flex-1 pr-4">
                            <Text className="text-white text-xl font-bold">{printer.name}</Text>
                            {subtitle ? (
                                <Text className="text-white/40 text-sm mt-0.5">{subtitle}</Text>
                            ) : null}
                        </View>
                        <TouchableOpacity
                            onPress={onClose}
                            activeOpacity={0.75}
                            className="w-8 h-8 rounded-full bg-white/8 border border-white/10 items-center justify-center"
                        >
                            <Xmark width={16} height={16} color="rgba(255,255,255,0.6)" strokeWidth={2} />
                        </TouchableOpacity>
                    </View>

                    <ScrollView showsVerticalScrollIndicator={false} contentContainerClassName="pt-2 pb-8">
                        {/* Print Settings */}
                        <View className="px-6 mb-6">
                            <SectionLabel>Print Settings</SectionLabel>
                            <SettingsCard>
                                <View className="flex-row items-center gap-4 px-4 py-3">
                                    <View className="flex-1">
                                        <Text className="text-white text-base font-semibold">Auto Print</Text>
                                        <Text className="text-white/40 text-xs mt-0.5">
                                            Automatically print when a new order arrives
                                        </Text>
                                    </View>
                                    <Switch
                                        value={autoPrint}
                                        onValueChange={(v) => update("acceptsAutoPrint", v)}
                                        trackColor={{ false: "rgba(255,255,255,0.18)", true: "rgba(196,181,253,0.55)" }}
                                        thumbColor={autoPrint ? "rgb(167,139,250)" : "rgb(229,229,229)"}
                                    />
                                </View>
                                <Divider />
                                <View className="px-4 py-3 gap-3">
                                    <Text className="text-white text-base font-semibold">Receipt Type</Text>
                                    <View className="flex-row rounded-xl p-0.5 bg-white/[0.04] border border-white/10">
                                        {RECEIPT_OPTIONS.map((opt) => {
                                            const selected = receiptType === opt;
                                            return (
                                                <Pressable
                                                    key={opt}
                                                    onPress={() => update("receiptType", opt)}
                                                    className={`flex-1 px-3 py-2 rounded-[10px] items-center ${selected ? "bg-white" : ""}`}
                                                >
                                                    <Text className={`text-sm font-bold capitalize ${selected ? "text-black" : "text-white/60"}`}>
                                                        {opt}
                                                    </Text>
                                                </Pressable>
                                            );
                                        })}
                                    </View>
                                </View>
                            </SettingsCard>
                        </View>

                        {/* Category Filters */}
                        <View className="px-6 mb-6">
                            <SectionLabel>Category Filters</SectionLabel>
                            <Text className="text-white/40 text-xs mb-2 leading-relaxed">
                                Restrict this printer to specific categories. Leave all off to print everything.
                            </Text>
                            <SettingsCard>
                                {categories.length === 0 ? (
                                    <View className="px-4 py-6">
                                        <Text className="text-white/30 text-sm">No categories found.</Text>
                                    </View>
                                ) : (
                                    categories.map((cat, i) => {
                                        const isOn = selectedCategoryIds.includes(cat.category_id);
                                        return (
                                            <View key={cat.category_id}>
                                                {i > 0 && <Divider />}
                                                <View className="flex-row items-center justify-between px-4 py-3">
                                                    <Text className="text-white text-base font-semibold">{cat.name}</Text>
                                                    <Switch
                                                        value={isOn}
                                                        onValueChange={() => toggleCategory(cat.category_id)}
                                                        trackColor={{ false: "rgba(255,255,255,0.18)", true: "rgba(196,181,253,0.55)" }}
                                                        thumbColor={isOn ? "rgb(167,139,250)" : "rgb(229,229,229)"}
                                                    />
                                                </View>
                                            </View>
                                        );
                                    })
                                )}
                            </SettingsCard>
                        </View>

                        {/* Advanced */}
                        <View className="px-6">
                            <TouchableOpacity
                                activeOpacity={0.75}
                                onPress={() => setAdvancedOpen((v) => !v)}
                                className={`flex-row items-center justify-between px-4 py-3 bg-lighterBg border border-white/10 ${advancedOpen ? "rounded-t-2xl" : "rounded-2xl"}`}
                            >
                                <Text className="text-white/60 text-base font-semibold">Advanced</Text>
                                {advancedOpen
                                    ? <NavArrowUp width={16} height={16} color="rgba(255,255,255,0.4)" strokeWidth={2} />
                                    : <NavArrowDown width={16} height={16} color="rgba(255,255,255,0.4)" strokeWidth={2} />
                                }
                            </TouchableOpacity>

                            {advancedOpen && (
                                <View className="bg-lighterBg border border-white/10 border-t-0 rounded-b-2xl px-4 pt-4 pb-4 gap-4">
                                    {dpi.type === "number" &&
                                        typeof dpi.value === "number" &&
                                        typeof dpi.min === "number" &&
                                        typeof dpi.max === "number" &&
                                        typeof dpi.step === "number" && (
                                            <NumericSlider
                                                label="Print Width"
                                                min={dpi.min}
                                                max={dpi.max}
                                                step={dpi.step}
                                                value={dpi.value}
                                                onCommit={(v) => update("dpi", v)}
                                                unitSuffix=" px"
                                            />
                                        )}
                                    {verticalScale.type === "number" &&
                                        typeof verticalScale.value === "number" &&
                                        typeof verticalScale.min === "number" &&
                                        typeof verticalScale.max === "number" &&
                                        typeof verticalScale.step === "number" && (
                                            <NumericSlider
                                                label="Vertical Scale"
                                                min={verticalScale.min}
                                                max={verticalScale.max}
                                                step={verticalScale.step}
                                                value={verticalScale.value}
                                                onCommit={(v) => update("verticalScale", v)}
                                                unitSuffix="×"
                                            />
                                        )}
                                    {threshold.type === "number" &&
                                        typeof threshold.value === "number" &&
                                        typeof threshold.min === "number" &&
                                        typeof threshold.max === "number" &&
                                        typeof threshold.step === "number" && (
                                            <NumericSlider
                                                label="Threshold"
                                                min={threshold.min}
                                                max={threshold.max}
                                                step={threshold.step}
                                                value={threshold.value}
                                                onCommit={(v) => update("threshold", v)}
                                                unitSuffix=""
                                            />
                                        )}
                                    <View className="border-t border-white/10 pt-4 flex-row items-center gap-4">
                                        <View className="flex-1">
                                            <Text className="text-white text-base font-semibold">Dithering</Text>
                                            <Text className="text-white/40 text-xs mt-0.5">
                                                Improves print quality for gradients and photos
                                            </Text>
                                        </View>
                                        <Switch
                                            value={dithering}
                                            onValueChange={(v) => update("effectDiffussion", v)}
                                            trackColor={{ false: "rgba(255,255,255,0.18)", true: "rgba(196,181,253,0.55)" }}
                                            thumbColor={dithering ? "rgb(167,139,250)" : "rgb(229,229,229)"}
                                        />
                                    </View>
                                    <View className="bg-white/[0.03] border border-white/10 rounded-xl px-3 py-3">
                                        <Text className="text-white/40 text-xs leading-relaxed">
                                            These settings affect print image quality. Only adjust if prints look incorrect.
                                        </Text>
                                    </View>
                                </View>
                            )}
                        </View>
                    </ScrollView>
                </View>
            </View>
        </Modal>
    );
}
