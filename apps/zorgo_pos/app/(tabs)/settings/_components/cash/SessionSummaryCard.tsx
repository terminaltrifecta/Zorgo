import React, { useState } from "react";
import { View, Text, TouchableOpacity, ActivityIndicator } from "react-native";
import { Plus, Minus, Printer } from "iconoir-react-native";
import useCashStore from "@zorgo/native/store/CashStore";
import usePrinterStore from "@zorgo/native/store/PrinterStore";
import { useLocationStore } from "@zorgo/universal/store/LocationStore";
import { SummaryRow } from "./SummaryRow";
import { formatCents, formatTimestamp } from "./cashHelpers";
import { printDrawerReport } from "@zorgo/native/store/PrinterStore";
interface DrawerTransaction {
    id: number;
    type: "deposit" | "withdrawal";
    amount: number;
    note?: string;
    createdAt: string;
}

export function SessionSummaryCard({
    startingCash,
    cashSalesTotal,
    depositTotal,
    withdrawalTotal,
    expectedCash,
    transactions,
}: {
    startingCash: number;
    cashSalesTotal: number;
    depositTotal: number;
    withdrawalTotal: number;
    expectedCash: number;
    transactions: DrawerTransaction[];
}) {
    const locationId = useLocationStore((s) => s.selectedLocation?.location_id);
    const activeSessionId = useCashStore((s) => s.activeSessionId);
    const openedAt = useCashStore((s) => s.openedAt);
    const [printing, setPrinting] = useState(false);

    const handlePrint = async () => {
        if (!activeSessionId || startingCash === null) return;
        const state = useCashStore.getState();
        const expectedCash = state.getExpectedCash();
        const actualCash = state.actualCash ?? 0;
        setPrinting(true);
        try {
            printDrawerReport({
                session: {
                    id: activeSessionId,
                    locationId: locationId ?? 0,
                    status: "closed",
                    startingCashAmount: startingCash,
                    openedAt: openedAt ?? "",
                    closedAt: new Date().toISOString(),
                    expectedCashAmount: expectedCash,
                    actualCashAmount: actualCash,
                    varianceAmount: expectedCash - actualCash,
                },
                transactions: state.drawerTransactions,
                charges: state.activeCharges,
            });
        } catch (e) {
            console.error("[SessionSummaryCard] print error:", e);
        } finally {
            setPrinting(false);
        }
    };
    const sorted = [...transactions].reverse();

    return (
        <View className="rounded-xl p-5 gap-1" style={{ backgroundColor: "#2a2a34" }}>
            {/* Header */}
            <View className="flex-row justify-between items-center mb-2">
                <Text className="text-white/60 text-sm font-semibold uppercase tracking-wider">
                    Session Summary
                </Text>
                <TouchableOpacity
                    onPress={handlePrint}
                    disabled={printing}
                    className="flex-row items-center gap-2 rounded-lg px-3 py-1.5"
                    style={{ backgroundColor: "#1e1e28" }}
                >
                    {printing ? (
                        <ActivityIndicator color="white" size="small" />
                    ) : (
                        <Printer color="rgba(255,255,255,0.6)" width={16} height={16} />
                    )}
                    <Text className="text-white/60 text-sm font-medium">Print</Text>
                </TouchableOpacity>
            </View>

            {/* Totals */}
            <SummaryRow label="Starting Cash" value={formatCents(startingCash)} />
            <SummaryRow label="Cash Sales" value={formatCents(cashSalesTotal)} />
            <SummaryRow label="Deposits" value={formatCents(depositTotal)} />
            <SummaryRow label="Withdrawals" value={`−${formatCents(withdrawalTotal)}`} />

            <View className="flex-row justify-between items-center pt-3 mt-1 border-t border-white/20">
                <Text className="text-white text-xl font-bold">Expected Cash</Text>
                <Text className="text-white text-xl font-bold">{formatCents(expectedCash)}</Text>
            </View>

            {/* Transactions list */}
            {sorted.length > 0 && (
                <>
                    <View className="mt-4 mb-1 border-t border-white/10 pt-3">
                        <Text className="text-white/40 text-xs uppercase tracking-wider font-semibold">
                            Deposits &amp; Withdrawals
                        </Text>
                    </View>
                    <View className="gap-2">
                        {sorted.map((tx) => (
                            <View
                                key={tx.id}
                                className="flex-row items-center justify-between py-2"
                            >
                                <View className="flex-row items-center gap-3">
                                    <View
                                        className={`w-7 h-7 rounded-full items-center justify-center ${tx.type === "deposit"
                                            ? "bg-green-500/20"
                                            : "bg-red-500/20"
                                            }`}
                                    >
                                        {tx.type === "deposit" ? (
                                            <Plus color="#4ade80" width={14} height={14} />
                                        ) : (
                                            <Minus color="#f87171" width={14} height={14} />
                                        )}
                                    </View>
                                    <View>
                                        <Text className="text-white font-medium capitalize text-sm">
                                            {tx.type}
                                        </Text>
                                        {tx.note ? (
                                            <Text className="text-white/40 text-xs">{tx.note}</Text>
                                        ) : null}
                                    </View>
                                </View>
                                <View className="items-end">
                                    <Text
                                        className="font-bold"
                                        style={{
                                            color: tx.type === "deposit" ? "#4ade80" : "#f87171",
                                        }}
                                    >
                                        {tx.type === "deposit" ? "+" : "−"}
                                        {formatCents(tx.amount)}
                                    </Text>
                                    <Text className="text-white/40 text-xs">
                                        {formatTimestamp(tx.createdAt)}
                                    </Text>
                                </View>
                            </View>
                        ))}
                    </View>
                </>
            )}
        </View>
    );
}
