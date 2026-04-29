import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ScrollView, Text, TouchableOpacity, View, Switch } from "react-native";
import Slider from "@react-native-community/slider";
import { Refresh } from "iconoir-react-native";
import BrandingStore from "@zorgo/universal/store/BrandingStore";
import MenuStore from "@zorgo/universal/store/MenuStore";
import { ReceiptStore } from "@zorgo/universal/store";
import { Receipt } from "@zorgo/native/components";
import { testOrder } from "@zorgo/universal";
import usePrintStore, {
  useGetConnectedPrinterIds,
  useGetError,
  useGetPrinterAssignments,
  useGetPrinterMetadata,
  useGetPrinterProfiles,
  useGetPrinterRouting,
  useGetPrinters,
  useGetScannedBluetoothPrinters,
  useGetStatus,
  type PrinterPaperPreset,
  type PrinterProfile,
  type PrinterRole,
} from "@zorgo/native/store/PrinterStore";

function getPrinterId(printer: any): string {
  return String(printer?.connectionSettings?.identifier || "");
}

function getPrinterLabel(printer: any): string {
  return String(
    printer?.information?.model ||
      printer?.connectionSettings?.identifier ||
      "Unknown Printer",
  );
}

function getConnectionType(printer: any): string {
  return String(printer?.connectionSettings?.type || "Unknown");
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

// Star Micronics devices advertise predictable name prefixes. Filtering on
// these prevents headphones, keyboards, and other BT devices from appearing
// in the "add printer" list after a raw Android BT scan.
const STAR_BT_NAME_PREFIXES = [
  "star ",
  "tsp",
  "mpop",
  "sm-l",
  "sm-t",
  "sm-s",
  "mcp",
  "bsc10",
  "sp500",
  "sp700",
];

function isLikelyStarBluetoothDevice(device: {
  name?: string | null;
}): boolean {
  const name = (device.name || "").toLowerCase().trim();
  return STAR_BT_NAME_PREFIXES.some((prefix) => name.startsWith(prefix));
}

function formatPresetLabel(preset: PrinterPaperPreset): string {
  switch (preset) {
    case "58mm":
      return "58mm";
    case "80mm":
      return "80mm";
    case "104mm":
      return "104mm";
    default:
      return "Custom";
  }
}

interface StepperSliderControlProps {
  label: string;
  description: string;
  value: number;
  min: number;
  max: number;
  step: number;
  suffix?: string;
  onChange: (value: number) => void;
}

function StepperSliderControl({
  label,
  description,
  value,
  min,
  max,
  step,
  suffix,
  onChange,
}: StepperSliderControlProps) {
  const displayValue = Number.isInteger(step)
    ? String(Math.round(value))
    : value.toFixed(1);

  return (
    <View className="flex flex-col gap-2 rounded-2xl border border-faintWhite/40 bg-primaryBg p-4">
      <View className="flex-row items-start justify-between gap-3">
        <View className="flex-1">
          <Text className="text-white text-lg font-semibold">{label}</Text>
          <Text className="text-white/60 text-sm">{description}</Text>
        </View>
        <Text className="text-white text-xl font-bold">
          {displayValue}
          {suffix || ""}
        </Text>
      </View>

      <View className="flex-row items-center gap-3">
        <TouchableOpacity
          onPress={() => onChange(clamp(value - step, min, max))}
          className="h-11 w-11 items-center justify-center rounded-full border border-faintWhite/40 bg-lighterBg"
        >
          <Text className="text-white text-2xl font-semibold">-</Text>
        </TouchableOpacity>

        <Slider
          style={{ flex: 1, height: 32 }}
          minimumValue={min}
          maximumValue={max}
          step={step}
          value={value}
          minimumTrackTintColor="#ffffff"
          maximumTrackTintColor="rgba(255,255,255,0.2)"
          thumbTintColor="#ffffff"
          onValueChange={onChange}
        />

        <TouchableOpacity
          onPress={() => onChange(clamp(value + step, min, max))}
          className="h-11 w-11 items-center justify-center rounded-full border border-faintWhite/40 bg-lighterBg"
        >
          <Text className="text-white text-2xl font-semibold">+</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

interface ChipToggleProps {
  label: string;
  active: boolean;
  onPress: () => void;
}

function ChipToggle({ label, active, onPress }: ChipToggleProps) {
  return (
    <TouchableOpacity
      onPress={onPress}
      className="rounded-full border px-4 py-2"
      style={{
        borderColor: active ? "white" : "rgba(255,255,255,0.2)",
        backgroundColor: active ? "rgba(255,255,255,0.14)" : "transparent",
      }}
    >
      <Text
        className={`text-sm font-semibold ${active ? "text-white" : "text-white/60"}`}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

interface SectionHeaderProps {
  title: string;
  subtitle?: string;
}

function SectionHeader({ title, subtitle }: SectionHeaderProps) {
  return (
    <View className="flex flex-col gap-1">
      <Text className="text-white text-xl font-bold">{title}</Text>
      {subtitle ? (
        <Text className="text-white/55 text-sm">{subtitle}</Text>
      ) : null}
    </View>
  );
}

const PAPER_PRESETS: PrinterPaperPreset[] = ["58mm", "80mm", "104mm", "custom"];
const ROLE_OPTIONS: { key: PrinterRole; label: string }[] = [
  { key: "register", label: "Register / drawer" },
  { key: "kitchen", label: "Kitchen" },
];

const PrinterSettingsPage = () => {
  const [expandedPrinterId, setExpandedPrinterId] = useState<string | null>(
    null,
  );
  const [testPrintingId, setTestPrintingId] = useState<string | null>(null);
  const [testPrintError, setTestPrintError] = useState<string | null>(null);
  const [connectingId, setConnectingId] = useState<string | null>(null);

  const discoveredPrinters = useGetPrinters();
  const printerAssignments = useGetPrinterAssignments();
  const printerProfiles = useGetPrinterProfiles();
  const printerMetadata = useGetPrinterMetadata();
  const printerRouting = useGetPrinterRouting();
  const connectedPrinterIds = useGetConnectedPrinterIds();
  const scannedBluetoothPrinters = useGetScannedBluetoothPrinters();
  const status = useGetStatus();
  const printerError = useGetError();

  const primaryColor = BrandingStore((state) => state.branding?.primary_color);
  const primaryText = BrandingStore((state) => state.branding?.primary_text);
  const receiptConfig = ReceiptStore((state) => state.activeReceipt.config);

  const categories = MenuStore((state) => state.categories);
  
  const sortedCategories = useMemo(
    () =>
      [...categories].sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
      ),
    [categories],
  );

  const initializeManager = usePrintStore((state) => state.initializeStarManager);
  const scanAndroidBluetooth = usePrintStore(
    (state) => state.scanAndroidBluetoothPrinters,
  );
  const addBluetoothPrinter = usePrintStore(
    (state) => state.addBluetoothPrinterByAddress,
  );
  const connectPrinter = usePrintStore((state) => state.connectPrinterById);
  const disconnectPrinter = usePrintStore(
    (state) => state.disconnectPrinterById,
  );
  const setPrinterRolesForId = usePrintStore(
    (state) => state.setPrinterRolesForId,
  );
  const setPrinterRoutingEnabled = usePrintStore(
    (state) => state.setPrinterRoutingEnabled,
  );
  const setPrinterProfile = usePrintStore((state) => state.setPrinterProfile);
  const getPrinterProfile = usePrintStore((state) => state.getPrinterProfile);
  const refreshPrinterMetadata = usePrintStore(
    (state) => state.refreshPrinterMetadata,
  );
  const applyPrinterRecommendation = usePrintStore(
    (state) => state.applyPrinterRecommendation,
  );
  const printTest = usePrintStore((state) => state.printTest);

  useEffect(() => {
    if (!expandedPrinterId) return;
    if (!connectedPrinterIds.includes(expandedPrinterId)) return;
    const metadata = printerMetadata[expandedPrinterId];
    if (metadata?.lastRefreshedAt) return;
    void refreshPrinterMetadata(expandedPrinterId).catch(() => undefined);
  }, [
    expandedPrinterId,
    connectedPrinterIds,
    printerMetadata,
    refreshPrinterMetadata,
  ]);

  const handleRoleToggle = (printerId: string, role: PrinterRole) => {
    const nextRoles = ROLE_OPTIONS.map((option) => option.key).filter(
      (optionRole) => {
        if (optionRole === role) {
          return !printerAssignments[role].includes(printerId);
        }
        return printerAssignments[optionRole].includes(printerId);
      },
    );
    setPrinterRolesForId(printerId, nextRoles);
  };

  const handleProfileChange = (
    printerId: string,
    patch: Partial<PrinterProfile>,
  ) => {
    setPrinterProfile(printerId, patch);
  };

  const handleAllowedCategoryToggle = useCallback(
    (printerId: string, profile: PrinterProfile, categoryId: number) => {
      const prev = profile.allowedCategoryIds;

      // No allow-list yet: turn this chip on and start a one-category filter.
      if (prev === undefined) {
        setPrinterProfile(printerId, { allowedCategoryIds: [categoryId] });
        return;
      }

      const isSelected = prev.includes(categoryId);
      const nextList = isSelected
        ? prev.filter((id) => id !== categoryId)
        : [...prev, categoryId].sort((a, b) => a - b);

      // No ids left: back to "print full ticket" (undefined), not an empty array.
      setPrinterProfile(printerId, {
        allowedCategoryIds: nextList.length > 0 ? nextList : undefined,
      });
    },
    [setPrinterProfile],
  );

  const handlePresetChange = (
    printerId: string,
    preset: PrinterPaperPreset,
  ) => {
    if (preset === "custom") {
      handleProfileChange(printerId, { paperPreset: preset });
      return;
    }
    const printableWidthMm =
      preset === "58mm" ? 48 : preset === "104mm" ? 104 : 72;
    const previewWidthPx =
      printableWidthMm <= 52 ? 220 : printableWidthMm >= 96 ? 440 : 320;
    handleProfileChange(printerId, {
      paperPreset: preset,
      printableWidthMm,
      previewWidthPx,
    });
  };

  const handleTestPrint = async (printerId: string) => {
    setTestPrintingId(printerId);
    setTestPrintError(null);
    try {
      await printTest(printerId);
    } catch (error) {
      setTestPrintError(
        error instanceof Error ? error.message : "Test print failed",
      );
    } finally {
      setTestPrintingId(null);
    }
  };

  const filteredBluetoothDevices = useMemo(
    () => scannedBluetoothPrinters.filter(isLikelyStarBluetoothDevice),
    [scannedBluetoothPrinters],
  );

  const printers = useMemo(
    () =>
      discoveredPrinters.map((printer) => {
        const printerId = getPrinterId(printer);
        return {
          printer,
          printerId,
          profile: printerProfiles[printerId] || getPrinterProfile(printerId),
          metadata: printerMetadata[printerId],
          isConnected: connectedPrinterIds.includes(printerId),
        };
      }),
    [
      connectedPrinterIds,
      discoveredPrinters,
      getPrinterProfile,
      printerMetadata,
      printerProfiles,
    ],
  );

  return (
    <ScrollView contentContainerClassName="flex flex-col gap-8 pb-24">
      <View className="flex flex-col gap-2">
        <Text className="text-4xl font-bold text-white">Printer workspace</Text>
        <Text className="max-w-[760px] text-white/65 text-base">
          Each printer now owns its role, routing, preview, test print, and
          print tuning in one place. Expand a printer to adjust it and see the
          receipt react immediately.
        </Text>
      </View>

      <View className="flex flex-col gap-3">
        <View className="flex-row flex-wrap gap-4">
          <TouchableOpacity
            onPress={() => initializeManager().catch(console.error)}
            disabled={status === "discovering"}
            activeOpacity={0.85}
            className="flex-row items-center gap-2 rounded-full border border-faintWhite/40 px-4 py-3"
            style={{ opacity: status === "discovering" ? 0.55 : 1 }}
          >
            <Refresh color="white" strokeWidth={2} width={18} height={18} />
            <Text className="text-white font-semibold">
              {status === "discovering" ? "Scanning…" : "Rescan Star printers"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => scanAndroidBluetooth().catch(console.error)}
            disabled={status === "scanning_bluetooth"}
            activeOpacity={0.85}
            className="flex-row items-center gap-2 rounded-full border border-faintWhite/40 px-4 py-3"
            style={{ opacity: status === "scanning_bluetooth" ? 0.55 : 1 }}
          >
            <Refresh color="white" strokeWidth={2} width={18} height={18} />
            <Text className="text-white font-semibold">
              {status === "scanning_bluetooth"
                ? "Scanning…"
                : "Scan Bluetooth devices"}
            </Text>
          </TouchableOpacity>
        </View>

        {printerError ? (
          <Text className="text-red-300 text-sm">{printerError}</Text>
        ) : null}
      </View>

      <View className="flex flex-col gap-4">
        {printers.map(
          ({ printer, printerId, profile, metadata, isConnected }) => {
            const isExpanded = expandedPrinterId === printerId;
            const assignedRoles = ROLE_OPTIONS.filter((role) =>
              printerAssignments[role.key].includes(printerId),
            ).map((role) => role.label);
            const effectiveDots = Math.round(
              (profile.printableWidthMm / 25.4) * profile.dpi,
            );

            return (
              <View
                key={printerId}
                className="overflow-hidden rounded-[28px] border border-faintWhite/35 bg-primaryBg"
              >
                <TouchableOpacity
                  activeOpacity={0.92}
                  onPress={() =>
                    setExpandedPrinterId((current) =>
                      current === printerId ? null : printerId,
                    )
                  }
                  className="flex flex-col gap-4 p-5"
                >
                  <View className="flex-row items-start justify-between gap-4">
                    <View className="flex-1">
                      <View className="flex-row items-center gap-3">
                        <View
                          className="h-3 w-3 rounded-full"
                          style={{
                            backgroundColor: isConnected
                              ? "#6ee7b7"
                              : "#f97316",
                          }}
                        />
                        <Text className="text-white text-2xl font-bold">
                          {getPrinterLabel(printer)}
                        </Text>
                      </View>

                      <Text className="mt-1 text-white/55">
                        {getConnectionType(printer)} • {printerId}
                      </Text>

                      <View className="mt-3 flex-row flex-wrap gap-2">
                        <View className="rounded-full bg-lighterBg px-3 py-1">
                          <Text className="text-white/75 text-xs font-semibold">
                            {isConnected ? "Connected" : "Disconnected"}
                          </Text>
                        </View>
                        <View className="rounded-full bg-lighterBg px-3 py-1">
                          <Text className="text-white/75 text-xs font-semibold">
                            {formatPresetLabel(profile.paperPreset)} paper
                          </Text>
                        </View>
                        <View className="rounded-full bg-lighterBg px-3 py-1">
                          <Text className="text-white/75 text-xs font-semibold">
                            {effectiveDots} dots wide
                          </Text>
                        </View>
                        {assignedRoles.length > 0 ? (
                          <View className="rounded-full bg-lighterBg px-3 py-1">
                            <Text className="text-white/75 text-xs font-semibold">
                              {assignedRoles.join(" • ")}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                    </View>

                    <View className="items-end gap-2">
                      <TouchableOpacity
                        onPress={async (event) => {
                          event.stopPropagation();
                          if (isConnected) {
                            disconnectPrinter(printerId);
                          } else {
                            setConnectingId(printerId);
                            try {
                              await connectPrinter(printerId);
                            } catch {
                              // failure surfaces via the store's error field
                            } finally {
                              setConnectingId(null);
                            }
                          }
                        }}
                        disabled={connectingId === printerId}
                        activeOpacity={0.85}
                        className="rounded-full px-4 py-2"
                        style={{
                          backgroundColor: isConnected
                            ? primaryColor
                            : "transparent",
                          borderWidth: isConnected ? 0 : 1,
                          borderColor: "rgba(255,255,255,0.3)",
                          opacity: connectingId === printerId ? 0.55 : 1,
                        }}
                      >
                        <Text
                          className="font-semibold"
                          style={{ color: isConnected ? primaryText : "white" }}
                        >
                          {connectingId === printerId
                            ? "Connecting…"
                            : isConnected
                              ? "Disconnect"
                              : "Connect"}
                        </Text>
                      </TouchableOpacity>

                      <Text className="text-white/45">
                        {isExpanded ? "Tap to collapse" : "Tap to expand"}
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>

                {isExpanded ? (
                  <View className="border-t border-faintWhite/20 p-5">
                    <View className="flex flex-col gap-6">
                      <View className="flex-row flex-wrap gap-3">
                        <TouchableOpacity
                          onPress={() =>
                            refreshPrinterMetadata(printerId).catch(
                              console.error,
                            )
                          }
                          className="rounded-full border border-faintWhite/40 px-4 py-3"
                        >
                          <Text className="text-white font-semibold">
                            Refresh printer info
                          </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          onPress={() => handleTestPrint(printerId)}
                          disabled={testPrintingId === printerId}
                          className="rounded-full border border-faintWhite/40 px-4 py-3"
                          style={{
                            opacity: testPrintingId === printerId ? 0.55 : 1,
                          }}
                        >
                          <Text className="text-white font-semibold">
                            {testPrintingId === printerId
                              ? "Printing..."
                              : "Test print this printer"}
                          </Text>
                        </TouchableOpacity>
                      </View>

                      <View className="flex flex-col gap-3">
                        <SectionHeader
                          title="Role assignment"
                          subtitle="Pick what this printer is responsible for."
                        />
                        <View className="flex-row flex-wrap gap-3">
                          {ROLE_OPTIONS.map((role) => (
                            <ChipToggle
                              key={role.key}
                              label={role.label}
                              active={printerAssignments[role.key].includes(
                                printerId,
                              )}
                              onPress={() =>
                                handleRoleToggle(printerId, role.key)
                              }
                            />
                          ))}
                        </View>
                      </View>

                      <View className="flex flex-col gap-3">
                        <SectionHeader
                          title="Print routing"
                          subtitle="These toggles decide whether this printer receives queued jobs."
                        />
                        <View className="flex flex-col gap-3 rounded-[24px] border border-faintWhite/30 bg-lighterBg p-4">
                          <View className="flex-row items-center justify-between">
                            <View className="flex-1 pr-4">
                              <Text className="text-white text-lg font-semibold">
                                Accept auto-print jobs
                              </Text>
                              <Text className="text-white/60 text-sm">
                                Order-listener jobs route here without manual
                                review.
                              </Text>
                            </View>
                            <Switch
                              value={printerRouting.autoPrintPrinterIds.includes(
                                printerId,
                              )}
                              onValueChange={(next) =>
                                setPrinterRoutingEnabled(
                                  "autoPrintPrinterIds",
                                  printerId,
                                  next,
                                )
                              }
                              trackColor={{
                                false: "rgba(255,255,255,0.18)",
                                true: String(primaryColor || "#ffffff"),
                              }}
                              thumbColor="#ffffff"
                            />
                          </View>

                          <View className="h-px bg-faintWhite/20" />

                          <View className="flex-row items-center justify-between">
                            <View className="flex-1 pr-4">
                              <Text className="text-white text-lg font-semibold">
                                Accept manual print jobs
                              </Text>
                              <Text className="text-white/60 text-sm">
                                Manual receipt prints and preview-triggered jobs
                                route here.
                              </Text>
                            </View>
                            <Switch
                              value={printerRouting.manualPrintPrinterIds.includes(
                                printerId,
                              )}
                              onValueChange={(next) =>
                                setPrinterRoutingEnabled(
                                  "manualPrintPrinterIds",
                                  printerId,
                                  next,
                                )
                              }
                              trackColor={{
                                false: "rgba(255,255,255,0.18)",
                                true: String(primaryColor || "#ffffff"),
                              }}
                              thumbColor="#ffffff"
                            />
                          </View>
                        </View>
                      </View>

                      <View className="flex flex-col gap-3">
                        <SectionHeader
                          title="Station items"
                          subtitle="By default this printer gets the full ticket. Select categories to only print line items in those categories on this device."
                        />
                        <View className="rounded-2xl border border-faintWhite bg-lighterBg p-4">
                          {profile.allowedCategoryIds !== undefined ? (
                            <TouchableOpacity
                              onPress={() =>
                                handleProfileChange(printerId, {
                                  allowedCategoryIds: undefined,
                                })
                              }
                              className="mb-3 self-start"
                            >
                              <Text className="text-base font-semibold text-primary">
                                All items (default)
                              </Text>
                            </TouchableOpacity>
                          ) : null}
                          {sortedCategories.length === 0 ? (
                            <Text className="text-sm text-white/60">
                              Menu categories not loaded yet.
                            </Text>
                          ) : (
                            <View className="flex-row flex-wrap gap-3">
                              {sortedCategories.map((c) => (
                                <ChipToggle
                                  key={c.category_id}
                                  label={c.name}
                                  active={
                                    profile.allowedCategoryIds?.includes(
                                      c.category_id,
                                    ) ?? false
                                  }
                                  onPress={() =>
                                    handleAllowedCategoryToggle(
                                      printerId,
                                      profile,
                                      c.category_id,
                                    )
                                  }
                                />
                              ))}
                            </View>
                          )}
                        </View>
                      </View>

                      <View className="flex flex-col gap-3">
                        <SectionHeader
                          title="Recommended setup"
                          subtitle="Derived from the printer model, connected status, and any detected paper width."
                        />
                        <View className="rounded-[24px] border border-faintWhite/30 bg-lighterBg p-4">
                          {metadata?.recommendation ? (
                            <View className="flex flex-col gap-3">
                              <Text className="text-white/70">
                                {metadata.recommendation.reason}
                              </Text>
                              <Text className="text-white text-base">
                                Recommended:{" "}
                                {formatPresetLabel(
                                  metadata.recommendation.paperPreset,
                                )}{" "}
                                • {metadata.recommendation.printableWidthMm}mm
                                printable width •{" "}
                                {metadata.recommendation.previewWidthPx}px
                                preview • {metadata.recommendation.dpi} dpi •
                                Y-scale{" "}
                                {metadata.recommendation.verticalScale.toFixed(
                                  2,
                                )}{" "}
                                • threshold {metadata.recommendation.threshold}
                              </Text>
                              <TouchableOpacity
                                onPress={() =>
                                  applyPrinterRecommendation(printerId)
                                }
                                className="self-start rounded-full px-4 py-3"
                                style={{ backgroundColor: primaryColor }}
                              >
                                <Text
                                  style={{ color: primaryText }}
                                  className="font-semibold"
                                >
                                  Apply recommendation
                                </Text>
                              </TouchableOpacity>
                            </View>
                          ) : (
                            <Text className="text-white/60">
                              Connect and refresh this printer to calculate a
                              recommendation.
                            </Text>
                          )}
                        </View>
                      </View>

                      <View className="flex flex-col gap-3">
                        <SectionHeader
                          title="Paper + image tuning"
                          subtitle="These controls update the rendered receipt immediately in the preview below."
                        />
                        <View className="flex-row flex-wrap gap-3">
                          {PAPER_PRESETS.map((preset) => (
                            <ChipToggle
                              key={preset}
                              label={formatPresetLabel(preset)}
                              active={profile.paperPreset === preset}
                              onPress={() =>
                                handlePresetChange(printerId, preset)
                              }
                            />
                          ))}
                        </View>

                        <StepperSliderControl
                          label="Preview width"
                          description="Controls the React Native receipt layout width in the live preview."
                          value={profile.previewWidthPx}
                          min={180}
                          max={520}
                          step={10}
                          suffix="px"
                          onChange={(value) =>
                            handleProfileChange(printerId, {
                              previewWidthPx: Math.round(value),
                            })
                          }
                        />

                        <StepperSliderControl
                          label="Printable width"
                          description="Controls the image width sent to the printer in millimeters."
                          value={profile.printableWidthMm}
                          min={40}
                          max={104}
                          step={1}
                          suffix="mm"
                          onChange={(value) =>
                            handleProfileChange(printerId, {
                              printableWidthMm: Math.round(value),
                              paperPreset: "custom",
                            })
                          }
                        />

                        <StepperSliderControl
                          label="DPI"
                          description="Controls the image density used when calculating print width in dots."
                          value={profile.dpi}
                          min={180}
                          max={300}
                          step={1}
                          onChange={(value) =>
                            handleProfileChange(printerId, {
                              dpi: Math.round(value),
                            })
                          }
                        />

                        <StepperSliderControl
                          label="Vertical stretch"
                          description="Corrects printers that compress or stretch the receipt vertically when printing the captured image."
                          value={profile.verticalScale}
                          min={0.7}
                          max={1.4}
                          step={0.01}
                          suffix="x"
                          onChange={(value) =>
                            handleProfileChange(printerId, {
                              verticalScale: Number(value.toFixed(2)),
                            })
                          }
                        />

                        <StepperSliderControl
                          label="Threshold"
                          description="Controls image binarization before printing. Lower is darker."
                          value={profile.threshold}
                          min={0}
                          max={255}
                          step={1}
                          onChange={(value) =>
                            handleProfileChange(printerId, {
                              threshold: Math.round(value),
                            })
                          }
                        />

                        <View className="flex-row items-center justify-between rounded-2xl border border-faintWhite/40 bg-primaryBg p-4">
                          <View className="flex-1 pr-4">
                            <Text className="text-white text-lg font-semibold">
                              Effect diffusion
                            </Text>
                            <Text className="text-white/60 text-sm">
                              Use StarXpand diffusion when converting the
                              receipt image to print data.
                            </Text>
                          </View>
                          <Switch
                            value={profile.effectDiffusion}
                            onValueChange={(next) =>
                              handleProfileChange(printerId, {
                                effectDiffusion: next,
                              })
                            }
                            trackColor={{
                              false: "rgba(255,255,255,0.18)",
                              true: String(primaryColor || "#ffffff"),
                            }}
                            thumbColor="#ffffff"
                          />
                        </View>
                      </View>

                      <View className="flex flex-col gap-3">
                        <SectionHeader
                          title="Live receipt preview"
                          subtitle="Change controls here and watch the receipt transform without leaving the page."
                        />
                        <View className="rounded-[28px] border border-faintWhite/30 bg-[#f3efe8] p-4">
                          <View className="mb-3 flex-row flex-wrap gap-2">
                            <View className="rounded-full bg-black/10 px-3 py-1">
                              <Text className="text-black/70 text-xs font-semibold">
                                Preview width {profile.previewWidthPx}px
                              </Text>
                            </View>
                            <View className="rounded-full bg-black/10 px-3 py-1">
                              <Text className="text-black/70 text-xs font-semibold">
                                Printable width {profile.printableWidthMm}mm
                              </Text>
                            </View>
                            <View className="rounded-full bg-black/10 px-3 py-1">
                              <Text className="text-black/70 text-xs font-semibold">
                                Computed image width {effectiveDots} dots
                              </Text>
                            </View>
                            <View className="rounded-full bg-black/10 px-3 py-1">
                              <Text className="text-black/70 text-xs font-semibold">
                                Vertical stretch{" "}
                                {profile.verticalScale.toFixed(2)}x
                              </Text>
                            </View>
                          </View>

                          <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                          >
                            <View className="rounded-[20px] border border-black/10 bg-white p-3">
                              <Receipt
                                order={testOrder as any}
                                config={receiptConfig as any}
                                printerProfileOverride={profile}
                                previewWidthPx={profile.previewWidthPx}
                              />
                            </View>
                          </ScrollView>
                        </View>
                      </View>

                      <View className="flex flex-col gap-3">
                        <SectionHeader
                          title="Printer details"
                          subtitle="Connected metadata is surfaced here to guide optimal setup."
                        />
                        <View className="rounded-[24px] border border-faintWhite/30 bg-lighterBg p-4">
                          <View className="flex-row flex-wrap gap-2">
                            {[
                              metadata?.detectedPaperWidth != null
                                ? `Detected paper width: ${metadata.detectedPaperWidth}mm`
                                : null,
                              metadata?.firmwareCurrentVersion
                                ? `Firmware: ${metadata.firmwareCurrentVersion}`
                                : null,
                              metadata?.firmwareLatestVersion
                                ? `Latest firmware: ${metadata.firmwareLatestVersion}`
                                : null,
                              metadata?.emulation
                                ? `Emulation: ${metadata.emulation}`
                                : null,
                              metadata?.lastRefreshedAt
                                ? `Last refreshed: ${new Date(metadata.lastRefreshedAt).toLocaleString()}`
                                : null,
                            ]
                              .filter(Boolean)
                              .map((item) => (
                                <View
                                  key={String(item)}
                                  className="rounded-full bg-primaryBg px-3 py-1"
                                >
                                  <Text className="text-white/75 text-xs font-semibold">
                                    {item}
                                  </Text>
                                </View>
                              ))}
                          </View>

                          {metadata?.connectionDetail ? (
                            <View className="mt-4 flex flex-col gap-1">
                              {Object.entries(metadata.connectionDetail)
                                .filter(([, value]) => Boolean(value))
                                .map(([key, value]) => (
                                  <Text key={key} className="text-white/70">
                                    {key}: {value}
                                  </Text>
                                ))}
                            </View>
                          ) : null}

                          {metadata?.lastStatus ? (
                            <View className="mt-4 flex flex-col gap-1">
                              {Object.entries(metadata.lastStatus).map(
                                ([key, value]) => (
                                  <Text key={key} className="text-white/60">
                                    {key}: {String(value)}
                                  </Text>
                                ),
                              )}
                            </View>
                          ) : null}

                          {metadata?.lastError ? (
                            <Text className="mt-4 text-red-300">
                              {metadata.lastError}
                            </Text>
                          ) : null}
                        </View>
                      </View>

                      {testPrintError && testPrintingId == null ? (
                        <Text className="text-red-300">{testPrintError}</Text>
                      ) : null}
                    </View>
                  </View>
                ) : null}
              </View>
            );
          },
        )}

        {printers.length === 0 ? (
          <View className="rounded-[24px] border border-faintWhite/35 p-8">
            <Text className="text-center text-white/55">
              No printers discovered yet. Rescan Star printers or add a
              Bluetooth printer below.
            </Text>
          </View>
        ) : null}
      </View>

      {scannedBluetoothPrinters.length > 0 ? (
        <View className="flex flex-col gap-3">
          <SectionHeader
            title="Bluetooth devices"
            subtitle="Add paired or discovered Bluetooth printers to the workspace."
          />
          {filteredBluetoothDevices.length > 0 ? (
            <View className="flex flex-col gap-3">
              {filteredBluetoothDevices.map((device: any) => (
                <TouchableOpacity
                  key={String(device.address)}
                  onPress={() =>
                    addBluetoothPrinter(
                      String(device.address),
                      String(device.name || "Bluetooth Printer"),
                    )
                  }
                  className="rounded-[22px] border border-faintWhite/35 bg-primaryBg p-4"
                >
                  <Text className="text-white text-lg font-semibold">
                    {String(device.name || "Unknown Bluetooth device")}
                  </Text>
                  <Text className="text-white/55">
                    {String(device.address)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          ) : (
            <Text className="text-white/55 text-sm">
              No Star printers found in the Bluetooth scan. Make sure the
              printer is powered on and in pairing mode.
            </Text>
          )}
        </View>
      ) : null}
    </ScrollView>
  );
};

export default PrinterSettingsPage;
