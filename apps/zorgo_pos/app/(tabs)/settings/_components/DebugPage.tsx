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
import {
    LocationStore,
    MenuStore,
    CartStore,
    ReceiptStore,
    BrandingStore,
    LogStore,
    PromotionStore,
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
// Automatic store flattening
// ---------------------------------------------------------------------------

const MAX_ARRAY_ITEMS = 20;
const MAX_ROWS_PER_STORE = 100;

function isPlainObject(value: unknown): value is Record<string, unknown> {
    if (value === null || typeof value !== "object") return false;
    const prototype = Object.getPrototypeOf(value);
    return prototype === Object.prototype || prototype === null;
}

function buildDebugRows(
    value: unknown,
    prefix = "",
    seen = new WeakSet<object>(),
): DebugRow[] {
    if (typeof value === "function") return [];

    if (
        value == null ||
        typeof value === "string" ||
        typeof value === "number" ||
        typeof value === "boolean" ||
        typeof value === "bigint" ||
        typeof value === "symbol" ||
        value instanceof Date
    ) {
        return prefix ? [{ name: prefix, value }] : [];
    }

    if (value instanceof Set) {
        const rows: DebugRow[] = prefix ? [{ name: `${prefix}.size`, value: value.size }] : [];
        return [
            ...rows,
            ...Array.from(value)
                .slice(0, MAX_ARRAY_ITEMS)
                .flatMap((entry, index) => buildDebugRows(entry, `${prefix}[${index}]`, seen)),
            ...(value.size > MAX_ARRAY_ITEMS
                ? [{
                    name: `${prefix} (truncated)`,
                    value: `${value.size - MAX_ARRAY_ITEMS} more entries`,
                }]
                : []),
        ];
    }

    if (value instanceof Map) {
        const rows: DebugRow[] = prefix ? [{ name: `${prefix}.size`, value: value.size }] : [];
        return [
            ...rows,
            ...Array.from(value.entries())
                .slice(0, MAX_ARRAY_ITEMS)
                .flatMap(([key, entryValue]) =>
                    buildDebugRows(entryValue, `${prefix}[${String(key)}]`, seen),
                ),
            ...(value.size > MAX_ARRAY_ITEMS
                ? [{
                    name: `${prefix} (truncated)`,
                    value: `${value.size - MAX_ARRAY_ITEMS} more entries`,
                }]
                : []),
        ];
    }

    if (Array.isArray(value)) {
        return [
            ...(prefix ? [{ name: `${prefix}.length`, value: value.length }] : []),
            ...value
                .slice(0, MAX_ARRAY_ITEMS)
                .flatMap((entry, index) => buildDebugRows(entry, `${prefix}[${index}]`, seen)),
            ...(value.length > MAX_ARRAY_ITEMS
                ? [{
                    name: `${prefix} (truncated)`,
                    value: `${value.length - MAX_ARRAY_ITEMS} more items`,
                }]
                : []),
        ];
    }

    if (typeof value === "object") {
        if (seen.has(value)) {
            return prefix ? [{ name: prefix, value: "[Circular]" }] : [];
        }
        seen.add(value);

        if (!isPlainObject(value)) {
            return prefix
                ? [{ name: prefix, value: `[${value.constructor?.name || "Object"}]` }]
                : [];
        }

        return Object.entries(value).flatMap(([key, entryValue]) =>
            buildDebugRows(entryValue, prefix ? `${prefix}.${key}` : key, seen),
        );
    }

    return prefix ? [{ name: prefix, value }] : [];
}

function buildStoreSection(title: string, state: object): DebugSection {
    const rows = buildDebugRows(state);
    return {
        title,
        rows:
            rows.length > MAX_ROWS_PER_STORE
                ? [
                    ...rows.slice(0, MAX_ROWS_PER_STORE),
                    {
                        name: "__truncated__",
                        value: `${rows.length - MAX_ROWS_PER_STORE} more rows not shown`,
                    },
                ]
                : rows,
    };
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

    const sessionState = SessionStore((s) => s);
    const deviceState = DeviceStore((s) => s);
    const locationState = LocationStore((s) => s);
    const menuState = MenuStore((s) => s);
    const orderState = OrderStore((s) => s);
    const cartState = CartStore((s) => s);
    const cashState = CashStore((s) => s);
    const receiptState = ReceiptStore((s) => s);
    const brandingState = BrandingStore((s) => s);
    const printerState = PrinterStore((s) => s);
    const logState = LogStore((s) => s);
    const promotionState = PromotionStore((s) => s);

    const orderInQuestion = useGetOrderInQuestion();
    const orderExpectedChannelName =
        orderState.location_id != null ? `orders-changes-${orderState.location_id}` : null;

    const sections: DebugSection[] = useMemo(
        () => [
            buildStoreSection("BrandingStore", brandingState),
            buildStoreSection("CartStore", cartState),
            buildStoreSection("CashStore", cashState),
            buildStoreSection("DeviceStore", deviceState),
            {
                title: "Derived",
                rows: [
                    { name: "order.expectedChannelName", value: orderExpectedChannelName },
                    { name: "printer.orderInQuestion", value: orderInQuestion },
                ],
            },
            buildStoreSection("LocationStore", locationState),
            buildStoreSection("LogStore", logState),
            buildStoreSection("MenuStore", menuState),
            buildStoreSection("OrderStore", orderState),
            buildStoreSection("PrinterStore", printerState),
            buildStoreSection("ReceiptStore", receiptState),
            buildStoreSection("SessionStore", sessionState),
            buildStoreSection("PromotionStore", promotionState),
        ],
        [
            brandingState,
            cartState,
            cashState,
            deviceState,
            locationState,
            logState,
            menuState,
            orderExpectedChannelName,
            orderInQuestion,
            orderState,
            printerState,
            receiptState,
            sessionState,
            promotionState,
        ],
    );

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
