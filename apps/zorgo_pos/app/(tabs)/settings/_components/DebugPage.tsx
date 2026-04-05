import { useState, useMemo } from "react";
import { View, Text, ScrollView, Platform, Pressable, TextInput } from "react-native";
import {
    SessionStore,
    DeviceStore,
    CashStore,
    PrinterStore,
    OrderStore,
} from "@zorgo/native/store";
import { useGetOrderInQuestion } from "@zorgo/native/store/PrinterStore";
import type { DeviceRecord, Location, LogEntry, Order } from "@zorgo/universal/interfaces";
import type { ReceiptConfig } from "@zorgo/universal/schemas";
import {
    LocationStore,
    MenuStore,
    CartStore,
    ReceiptStore,
    BrandingStore,
    LogStore,
} from "@zorgo/universal/store";

const mono = Platform.select({
    ios: "Menlo",
    android: "monospace",
    default: "monospace",
});

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type DebugRow = { name: string; value: unknown };
type DebugSection = { title: string; rows: DebugRow[] };

// ---------------------------------------------------------------------------
// Formatting
// ---------------------------------------------------------------------------

function formatDebugValue(value: unknown): string {
    if (value === undefined) return "undefined";
    if (value === null) return "null";
    if (typeof value === "string") return value;
    if (typeof value === "number" || typeof value === "boolean" || typeof value === "bigint") {
        return String(value);
    }
    if (typeof value === "symbol") return value.toString();
    if (typeof value === "function") {
        return `[Function ${value.name || "anonymous"}]`;
    }
    if (value instanceof Set) {
        try {
            return JSON.stringify([...value], null, 2);
        } catch {
            return `[Set size ${value.size}]`;
        }
    }
    if (value instanceof Map) {
        try {
            return JSON.stringify(Object.fromEntries(value), null, 2);
        } catch {
            return `[Map size ${value.size}]`;
        }
    }
    try {
        return JSON.stringify(value, null, 2);
    } catch {
        return String(value);
    }
}

// ---------------------------------------------------------------------------
// Row data builders (pure functions, not React components)
// ---------------------------------------------------------------------------

function deviceRecordRows(prefix: string, device: DeviceRecord | null): DebugRow[] {
    if (!device) return [{ name: `${prefix} (null)`, value: null }];
    return [
        { name: `${prefix}.device_id`, value: device.device_id },
        { name: `${prefix}.device_type`, value: device.device_type },
        { name: `${prefix}.location_id`, value: device.location_id },
        { name: `${prefix}.device_name`, value: device.device_name },
        { name: `${prefix}.active`, value: device.active },
        { name: `${prefix}.serial_number`, value: device.serial_number },
        { name: `${prefix}.last_seen`, value: device.last_seen },
    ];
}

function locationRows(prefix: string, location: Location | null): DebugRow[] {
    if (!location) return [{ name: `${prefix} (null)`, value: null }];
    return [
        { name: `${prefix}.location_id`, value: location.location_id },
        { name: `${prefix}.franchise_id`, value: location.franchise_id },
        { name: `${prefix}.name`, value: location.name },
        { name: `${prefix}.address`, value: location.address ?? null },
        { name: `${prefix}.force_close`, value: location.force_close ?? null },
        { name: `${prefix}.stripe_account_id`, value: location.stripe_account_id ?? null },
        { name: `${prefix}.stripe_location_id`, value: location.stripe_location_id ?? null },
    ];
}

function receiptConfigRows(config: ReceiptConfig): DebugRow[] {
    return [
        { name: "config.global.font_family", value: config.global?.font_family },
        { name: "config.global.base_font_size", value: config.global?.base_font_size },
        { name: "config.global.text_alignment", value: config.global?.text_alignment },
        { name: "config.header.show_logo", value: config.header?.show_logo },
        { name: "config.header.show_customer_name", value: config.header?.show_customer_name },
        { name: "config.header.show_time_info", value: config.header?.show_time_info },
        { name: "config.header.show_order_number", value: config.header?.show_order_number },
        { name: "config.header.order_number_style", value: config.header?.order_number_style },
        { name: "config.body.show_modifiers", value: config.body?.show_modifiers },
        { name: "config.body.show_item_notes", value: config.body?.show_item_notes },
        { name: "config.body.show_prices", value: config.body?.show_prices },
        { name: "config.body.compact_view", value: config.body?.compact_view },
        { name: "config.footer.show_tax_breakdown", value: config.footer?.show_tax_breakdown },
        { name: "config.footer.custom_message", value: config.footer?.custom_message },
    ];
}

function formatOrderOneLine(o: Order): string {
    const tp = o.time_placed;
    const placed =
        tp instanceof Date ? tp.toISOString() : tp != null ? String(tp) : "";
    return `status=${o.order_status} method=${o.method_id} placed=${placed}`;
}

function orderPreviewRows(orders: Order[]): DebugRow[] {
    const preview = orders.slice(0, 12);
    return [
        { name: "orders.count", value: orders.length },
        ...preview.map((o) => ({
            name: `order #${o.order_id}`,
            value: formatOrderOneLine(o),
        })),
    ];
}

function printJobRows(queue: { order: Order; source: string }[]): DebugRow[] {
    if (queue.length === 0) return [{ name: "printJobQueue", value: "(empty)" }];
    return queue.map((item, i) => ({
        name: `printJobQueue[${i}]`,
        value: `order_id=${item.order.order_id} source=${item.source}`,
    }));
}

function logBufferRows(buffer: LogEntry[]): DebugRow[] {
    if (buffer.length === 0) return [{ name: "buffer", value: "(empty)" }];
    return buffer.map((entry, i) => ({
        name: `buffer[${i}] ${entry.level}`,
        value: `${entry.timestamp} — ${entry.message}`,
    }));
}

// ---------------------------------------------------------------------------
// UI components
// ---------------------------------------------------------------------------

/** One-line or short values stay open; longer / multiline rows can fold. */
const COLLAPSE_WHEN_LONGER_THAN = 140;

function DebugValueRow({ name, value }: { name: string; value: unknown }) {
    const formatted = useMemo(() => formatDebugValue(value), [value]);
    const isCollapsible =
        formatted.includes("\n") || formatted.length > COLLAPSE_WHEN_LONGER_THAN;
    const [expanded, setExpanded] = useState(false);

    const valueTextProps = {
        style: { fontFamily: mono } as const,
        className: "text-white/90 text-xs leading-5",
    };

    const titleRow = (
        <View className="min-w-0 flex-1 flex-row flex-wrap items-center gap-x-2">
            <Text className="text-white text-sm font-medium">{name}</Text>
        </View>
    );

    return (
        <View className="border-b border-faintWhite/60 py-2.5 last:border-b-0">
            {isCollapsible ? (
                <Pressable
                    onPress={() => setExpanded((e) => !e)}
                    className="mb-1.5 flex-row items-center justify-between gap-2 active:opacity-70"
                >
                    {titleRow}
                    <Text className="shrink-0 text-white/45 text-xs" selectable={false}>
                        {expanded ? "▼" : "▶"}
                    </Text>
                </Pressable>
            ) : (
                <View className="mb-1.5 flex-row items-center gap-2">{titleRow}</View>
            )}
            {isCollapsible && !expanded ? (
                <Pressable onPress={() => setExpanded(true)} className="active:opacity-80">
                    <Text
                        {...valueTextProps}
                        numberOfLines={4}
                        ellipsizeMode="tail"
                        selectable={false}
                    >
                        {formatted}
                    </Text>
                </Pressable>
            ) : (
                <Text {...valueTextProps} selectable>
                    {formatted}
                </Text>
            )}
        </View>
    );
}

function DebugStoreSection({
    title,
    rows,
    defaultExpanded = false,
    searchQuery = "",
}: {
    title: string;
    rows: DebugRow[];
    defaultExpanded?: boolean;
    searchQuery?: string;
}) {
    const [open, setOpen] = useState(defaultExpanded);

    const filteredRows = useMemo(() => {
        if (!searchQuery) return rows;
        return rows.filter(
            (r) =>
                r.name.toLowerCase().includes(searchQuery) ||
                formatDebugValue(r.value).toLowerCase().includes(searchQuery),
        );
    }, [rows, searchQuery]);

    // Hide sections with no matches while searching
    if (searchQuery && filteredRows.length === 0) return null;

    // Auto-expand when a search query produces matches
    const effectiveOpen = (searchQuery.length > 0 && filteredRows.length > 0) || open;
    const isFiltered = searchQuery.length > 0 && filteredRows.length !== rows.length;

    return (
        <View className="mb-2 overflow-hidden rounded-lg border border-faintWhite">
            <Pressable
                onPress={() => setOpen((o) => !o)}
                className="flex-row items-center justify-between gap-2 bg-lighterBg/50 px-3 py-2.5 active:opacity-80"
            >
                <Text className="text-zirple-100 text-base font-semibold">{title}</Text>
                <View className="shrink-0 flex-row items-center gap-2">
                    <Text className="text-white/40 text-xs">
                        {isFiltered
                            ? `${filteredRows.length} / ${rows.length} fields`
                            : `${rows.length} fields`}
                    </Text>
                    <Text className="text-white/50 text-sm" selectable={false}>
                        {effectiveOpen ? "▼" : "▶"}
                    </Text>
                </View>
            </Pressable>
            {effectiveOpen ? (
                <View className="border-t border-faintWhite bg-darkerBg/30 px-3 pb-1 pt-0.5">
                    {filteredRows.map((row) => (
                        <DebugValueRow key={row.name} name={row.name} value={row.value} />
                    ))}
                </View>
            ) : null}
        </View>
    );
}

// ---------------------------------------------------------------------------
// Main page
// ---------------------------------------------------------------------------

export default function DebugPage() {
    const [searchQuery, setSearchQuery] = useState("");
    const normalizedQuery = searchQuery.toLowerCase().trim();

    // SessionStore
    const user = SessionStore((s) => s.user);
    const timeInitialized = SessionStore((s) => s.timeInitialized);
    const sessionLogLevel = SessionStore((s) => s.logLevel);

    // DeviceStore
    const device = DeviceStore((s) => s.device);
    const deviceStatus = DeviceStore((s) => s.status);
    const deviceError = DeviceStore((s) => s.error);
    const deviceSerialNumber = DeviceStore((s) => s.serialNumber);
    const deviceAppSource = DeviceStore((s) => s.appSource);
    const deviceAppVersion = DeviceStore((s) => s.appVersion);

    // LocationStore
    const franchiseId = LocationStore((s) => s.franchiseId);
    const selectedLocation = LocationStore((s) => s.selectedLocation);
    const locationDevice = LocationStore((s) => s.device);
    const locations = LocationStore((s) => s.locations);
    const forceClose = LocationStore((s) => s.forceClose);

    // MenuStore
    const menuFranchiseId = MenuStore((s) => s.franchiseId);
    const menuItemCount = MenuStore((s) => s.items?.length ?? 0);
    const menuCategoryCount = MenuStore((s) => s.categories?.length ?? 0);
    const menuRuleCount = MenuStore((s) => s.rules?.length ?? 0);
    const menuComponentCount = MenuStore((s) => s.components?.length ?? 0);
    const menuLastUpdatedAt = MenuStore((s) => s.lastUpdatedAt);

    // OrderStore
    const orders = OrderStore((s) => s.orders ?? []);
    const orderLocationId = OrderStore((s) => s.location_id);
    const orderSubscribeStatus = OrderStore((s) => s.orderListenerSubscribeStatus);
    const orderSubscribeStatusAt = OrderStore((s) => s.orderListenerSubscribeStatusAt);
    const orderChannel = OrderStore((s) => s.channel as { topic?: string; state?: string } | null);
    const orderSafetyRefetchScheduled = OrderStore((s) => s.safetyRefetchTimer != null);
    const orderReconnectScheduled = OrderStore((s) => s.reconnectTimer != null);

    // CartStore
    const cartLocationId = CartStore((s) => s.workingOrder.location_id);
    const cartOrderId = CartStore((s) => s.workingOrder.order_id);
    const cartItemCount = CartStore((s) => s.workingOrder.items?.length ?? 0);
    const cartTypeId = CartStore((s) => s.workingOrder.type_id);
    const cartMethodId = CartStore((s) => s.workingOrder.method_id);

    // CashStore
    const cashActiveSessionId = CashStore((s) => s.activeSessionId);
    const cashLocationId = CashStore((s) => s.locationId);
    const cashStartingCash = CashStore((s) => s.startingCash);
    const cashOpenedAt = CashStore((s) => s.openedAt);

    // ReceiptStore
    const receiptType = ReceiptStore((s) => s.receiptType);
    const receiptConfig = ReceiptStore((s) => s.activeReceipt.config);

    // BrandingStore
    const brandingDesignId = BrandingStore((s) => s.branding.design_id);
    const brandingFranchiseId = BrandingStore((s) => s.branding.franchise_id);
    const brandingPrimaryColor = BrandingStore((s) => s.branding.primary_color);
    const brandingPrimaryText = BrandingStore((s) => s.branding.primary_text);
    const brandingAccentColor = BrandingStore((s) => s.branding.accent_color);
    const brandingAccentText = BrandingStore((s) => s.branding.accent_text);
    const brandingBackgroundColor = BrandingStore((s) => s.branding.background_color);
    const brandingBackgroundText = BrandingStore((s) => s.branding.background_text);
    const brandingCreatedAt = BrandingStore((s) => s.branding.created_at ?? null);
    const brandingUpdatedAt = BrandingStore((s) => s.branding.updated_at ?? null);

    // PrinterStore
    const orderInQuestion = useGetOrderInQuestion();
    const printerStatus = PrinterStore((s) => s.status);
    const printerError = PrinterStore((s) => s.error);
    const printerIsProcessing = PrinterStore((s) => s.isProcessing);
    const printerReceiptReady = PrinterStore((s) => s.receiptReady);
    const printerQueueLength = PrinterStore((s) => s.printJobQueue.length);
    const printerPrintJobQueue = PrinterStore((s) => s.printJobQueue);
    const printerPrintedOrderIds = PrinterStore((s) => [...s.printedOrderIds].join(", ") || "(none)");
    const printerConnectedIds = PrinterStore((s) => s.connectedPrinterIds.join(", ") || "(none)");
    const printerDiscoveredCount = PrinterStore((s) => s.discoveredPrinters?.length ?? 0);

    // LogStore
    const logDeviceId = LogStore((s) => s.context?.deviceId ?? null);
    const logLocationId = LogStore((s) => s.context?.locationId ?? null);
    const logAppSource = LogStore((s) => s.context?.appSource ?? null);
    const logAppVersion = LogStore((s) => s.context?.appVersion ?? null);
    const logContextNull = LogStore((s) => s.context == null);
    const logWifi = LogStore((s) => s.connectivityStatus.wifi);
    const logInternet = LogStore((s) => s.connectivityStatus.internet);
    const logBluetooth = LogStore((s) => s.connectivityStatus.bluetooth);
    const logApi = LogStore((s) => s.connectivityStatus.api);
    const logConnectivityLastChecked = LogStore((s) => s.connectivityStatus.lastChecked);
    const logBuffer = LogStore((s) => s.buffer);
    const logHeartbeatActive = LogStore((s) => s.heartbeatInterval != null);

    const orderExpectedChannelName =
        orderLocationId != null ? `orders-changes-${orderLocationId}` : null;

    // Build sections alphabetically
    const sections: DebugSection[] = [
        {
            title: "BrandingStore",
            rows: [
                { name: "branding.design_id", value: brandingDesignId },
                { name: "branding.franchise_id", value: brandingFranchiseId },
                { name: "branding.primary_color", value: brandingPrimaryColor },
                { name: "branding.primary_text", value: brandingPrimaryText },
                { name: "branding.accent_color", value: brandingAccentColor },
                { name: "branding.accent_text", value: brandingAccentText },
                { name: "branding.background_color", value: brandingBackgroundColor },
                { name: "branding.background_text", value: brandingBackgroundText },
                { name: "branding.created_at", value: brandingCreatedAt },
                { name: "branding.updated_at", value: brandingUpdatedAt },
            ],
        },
        {
            title: "CartStore",
            rows: [
                { name: "workingOrder.location_id", value: cartLocationId },
                { name: "workingOrder.order_id", value: cartOrderId },
                { name: "workingOrder.items.length", value: cartItemCount },
                { name: "workingOrder.type_id", value: cartTypeId },
                { name: "workingOrder.method_id", value: cartMethodId },
            ],
        },
        {
            title: "CashStore",
            rows: [
                { name: "activeSessionId", value: cashActiveSessionId },
                { name: "locationId", value: cashLocationId },
                { name: "startingCash", value: cashStartingCash },
                { name: "openedAt", value: cashOpenedAt },
            ],
        },
        {
            title: "DeviceStore",
            rows: [
                ...deviceRecordRows("device", device),
                { name: "store.status", value: deviceStatus },
                { name: "store.error", value: deviceError },
                { name: "store.serialNumber (hardware)", value: deviceSerialNumber },
                { name: "store.appSource", value: deviceAppSource },
                { name: "store.appVersion", value: deviceAppVersion },
            ],
        },
        {
            title: "LocationStore",
            rows: [
                { name: "franchiseId", value: franchiseId },
                ...locationRows("selectedLocation", selectedLocation),
                ...deviceRecordRows("device (copy for init)", locationDevice),
                { name: "forceClose", value: forceClose },
                { name: "locations.length", value: locations.length },
                ...locations.slice(0, 40).map((loc) => ({
                    name: `locations[${loc.location_id}]`,
                    value: `${loc.name ?? "(unnamed)"} · franchise ${loc.franchise_id}`,
                })),
                ...(locations.length > 40
                    ? [
                          {
                              name: "locations (not listed)",
                              value: `${locations.length - 40} more — expand a single location via API/data if needed`,
                          },
                      ]
                    : []),
            ],
        },
        {
            title: "LogStore",
            rows: [
                { name: "context.isSet", value: !logContextNull },
                { name: "context.deviceId", value: logDeviceId },
                { name: "context.locationId", value: logLocationId },
                { name: "context.appSource", value: logAppSource },
                { name: "context.appVersion", value: logAppVersion },
                { name: "connectivity.wifi", value: logWifi },
                { name: "connectivity.internet", value: logInternet },
                { name: "connectivity.bluetooth", value: logBluetooth },
                { name: "connectivity.api", value: logApi },
                { name: "connectivity.lastChecked", value: logConnectivityLastChecked },
                { name: "heartbeatActive", value: logHeartbeatActive },
                ...logBufferRows(logBuffer),
            ],
        },
        {
            title: "MenuStore",
            rows: [
                { name: "franchiseId", value: menuFranchiseId },
                { name: "items.length", value: menuItemCount },
                { name: "categories.length", value: menuCategoryCount },
                { name: "rules.length", value: menuRuleCount },
                { name: "components.length", value: menuComponentCount },
                { name: "lastUpdatedAt", value: menuLastUpdatedAt },
            ],
        },
        {
            title: "OrderStore",
            rows: [
                { name: "realtime.location_id", value: orderLocationId },
                { name: "realtime.expectedChannelName", value: orderExpectedChannelName },
                { name: "realtime.subscribeStatus", value: orderSubscribeStatus },
                {
                    name: "realtime.subscribeStatusAt",
                    value:
                        orderSubscribeStatusAt != null
                            ? new Date(orderSubscribeStatusAt).toISOString()
                            : null,
                },
                { name: "realtime.channel.topic", value: orderChannel?.topic ?? null },
                { name: "realtime.channel.state", value: orderChannel?.state ?? null },
                { name: "realtime.safetyRefetchScheduled", value: orderSafetyRefetchScheduled },
                { name: "realtime.reconnectScheduled", value: orderReconnectScheduled },
                ...orderPreviewRows(orders),
            ],
        },
        {
            title: "PrinterStore",
            rows: [
                { name: "status", value: printerStatus },
                { name: "error", value: printerError },
                { name: "isProcessing", value: printerIsProcessing },
                { name: "receiptReady", value: printerReceiptReady },
                { name: "printJobQueue.length", value: printerQueueLength },
                ...printJobRows(printerPrintJobQueue),
                { name: "printedOrderIds", value: printerPrintedOrderIds },
                { name: "connectedPrinterIds", value: printerConnectedIds },
                { name: "discoveredPrinters.length", value: printerDiscoveredCount },
                { name: "orderInQuestion (full order)", value: orderInQuestion },
            ],
        },
        {
            title: "ReceiptStore",
            rows: [
                { name: "receiptType", value: receiptType },
                ...receiptConfigRows(receiptConfig),
            ],
        },
        {
            title: "SessionStore",
            rows: [
                { name: "user.id", value: user?.id ?? null },
                { name: "user.email", value: user?.email ?? null },
                { name: "user.phone", value: user?.phone ?? null },
                { name: "user.created_at", value: user?.created_at ?? null },
                { name: "user.last_sign_in_at", value: user?.last_sign_in_at ?? null },
                { name: "user.user_metadata", value: user?.user_metadata ?? null },
                { name: "user.app_metadata", value: user?.app_metadata ?? null },
                { name: "timeInitialized", value: timeInitialized },
                { name: "logLevel", value: sessionLogLevel },
            ],
        },
    ];

    return (
        <ScrollView
            className="flex-1"
            contentContainerClassName="flex flex-col px-1 pb-8"
            keyboardShouldPersistTaps="handled"
        >
            <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Search fields..."
                placeholderTextColor="rgba(255,255,255,0.3)"
                clearButtonMode="while-editing"
                autoCorrect={false}
                autoCapitalize="none"
                className="mb-3 rounded-lg border border-faintWhite bg-lighterBg/30 px-3 py-2 text-white text-sm"
                style={{ fontFamily: mono }}
            />
            {sections.map((section) => (
                <DebugStoreSection
                    key={section.title}
                    title={section.title}
                    rows={section.rows}
                    searchQuery={normalizedQuery}
                />
            ))}
        </ScrollView>
    );
}
