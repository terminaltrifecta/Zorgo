import React, { useEffect, useState } from "react";
import { View, Text, TouchableOpacity, ActivityIndicator } from "react-native";
import { Plus, Minus, Printer, NavArrowDown, NavArrowRight } from "iconoir-react-native";
import useCashStore, { PastSession, PastSessionDetails } from "@zorgo/native/store/CashStore";
import usePrinterStore from "@zorgo/native/store/PrinterStore";
import { SummaryRow } from "./SummaryRow";
import { formatCents, formatTimestamp, formatDateTime } from "./cashHelpers";

export function PastDaySessionCard({
    session,
    initiallyExpanded = true,
}: {
    session: PastSession;
    initiallyExpanded?: boolean;
}) {
    const fetchSessionDetails = useCashStore((s) => s.fetchSessionDetails);
    const [expanded, setExpanded] = useState(initiallyExpanded);
    const [details, setDetails] = useState<PastSessionDetails | null>(null);
    const [loading, setLoading] = useState(false);
    const [printing, setPrinting] = useState(false);

    useEffect(() => {
        if (!expanded || details !== null) return;
        setLoading(true);
        fetchSessionDetails(session.id)
            .then(setDetails)
            .catch((e) => console.error("[PastDaySessionCard] fetch error:", e))
            .finally(() => setLoading(false));
    }, [expanded, session.id]);

    const cashSalesTotal =
        details?.charges
            .filter((c) => c.payment_method === "cash" && !c.refund_amount)
            .reduce((s, c) => s + c.total, 0) ?? 0;

    const cashRefundsTotal =
        details?.charges
            .filter((c) => c.payment_method === "cash" && c.refund_amount)
            .reduce((s, c) => s + (c.refund_amount ?? 0), 0) ?? 0;

    const depositTotal =
        details?.transactions
            .filter((t) => t.type === "deposit")
            .reduce((s, t) => s + t.amount, 0) ?? 0;

    const withdrawalTotal =
        details?.transactions
            .filter((t) => t.type === "withdrawal")
            .reduce((s, t) => s + t.amount, 0) ?? 0;

    const variance = session.varianceAmount;
    const varianceColor = variance >= 0 ? "#4ade80" : "#f87171";

    const handlePrint = async () => {
        if (!details) return;
        setPrinting(true);
        try {
            await usePrinterStore.getState().printDrawerReport({
                session,
                transactions: details.transactions,
                charges: details.charges,
            });
        } catch (e) {
            console.error("[PastDaySessionCard] print error:", e);
        } finally {
            setPrinting(false);
        }
    };

    return (
        <View className="rounded-xl overflow-hidden" style={{ backgroundColor: "#2a2a34" }}>
            {/* Header — always visible, tap to expand/collapse */}
            <TouchableOpacity
                onPress={() => setExpanded((v) => !v)}
                activeOpacity={0.7}
                className="flex-row items-center justify-between p-5"
            >
                <View className="flex-row items-center gap-2 flex-1">
                    {expanded ? (
                        <NavArrowDown color="rgba(255,255,255,0.4)" width={16} height={16} />
                    ) : (
                        <NavArrowRight color="rgba(255,255,255,0.4)" width={16} height={16} />
                    )}
                    <Text className="text-white font-bold text-base flex-shrink">
                        {formatDateTime(session.openedAt)} – {formatDateTime(session.closedAt)}
                    </Text>
                </View>
                {expanded && (
                    <TouchableOpacity
                        onPress={handlePrint}
                        disabled={printing || loading || !details}
                        className="flex-row items-center gap-2 rounded-xl px-3 py-1.5 ml-3"
                        style={{ backgroundColor: "#1e1e28" }}
                    >
                        {printing ? (
                            <ActivityIndicator color="white" size="small" />
                        ) : (
                            <Printer color="white" width={16} height={16} />
                        )}
                        <Text className="text-white/70 text-sm font-semibold">Print</Text>
                    </TouchableOpacity>
                )}
            </TouchableOpacity>

            {expanded && (
            <View className="px-5 pb-5 gap-3">
            {loading ? (
                <View className="items-center py-6">
                    <ActivityIndicator color="white" />
                </View>
            ) : (
                <>
                    {/* Summary */}
                    <View className="rounded-xl p-4 gap-1" style={{ backgroundColor: "#1e1e28" }}>
                        <Text className="text-white/40 text-xs uppercase tracking-wider font-semibold mb-2">
                            Summary
                        </Text>
                        <SummaryRow label="Starting Cash" value={formatCents(session.startingCashAmount)} />
                        <SummaryRow label="Cash Sales" value={formatCents(cashSalesTotal)} />
                        {cashRefundsTotal > 0 && (
                            <SummaryRow label="Cash Refunds" value={`−${formatCents(cashRefundsTotal)}`} />
                        )}
                        <SummaryRow label="Deposits" value={formatCents(depositTotal)} />
                        <SummaryRow label="Withdrawals" value={`−${formatCents(withdrawalTotal)}`} />
                        <SummaryRow
                            label="Expected Cash"
                            value={formatCents(session.expectedCashAmount)}
                            highlight
                        />
                        <SummaryRow
                            label="Actual Cash"
                            value={formatCents(session.actualCashAmount)}
                            highlight
                        />
                        <View className="flex-row justify-between items-center py-2 mt-1 border-t border-white/10">
                            <Text className="text-white font-bold text-lg">Variance</Text>
                            <Text className="text-lg font-bold" style={{ color: varianceColor }}>
                                {(variance >= 0 ? "+" : "") + formatCents(variance)}
                            </Text>
                        </View>
                    </View>

                    {/* Deposits & Withdrawals */}
                    {details && details.transactions.length > 0 && (
                        <View className="gap-2">
                            <Text className="text-white/40 text-xs uppercase tracking-wider font-semibold">
                                Deposits &amp; Withdrawals
                            </Text>
                            {details.transactions.map((tx) => (
                                <View
                                    key={tx.id}
                                    className="rounded-xl p-3 flex-row items-center justify-between"
                                    style={{ backgroundColor: "#1e1e28" }}
                                >
                                    <View className="flex-row items-center gap-3">
                                        <View
                                            className={`w-7 h-7 rounded-full items-center justify-center ${
                                                tx.type === "deposit"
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
                    )}

                    {/* Cash Sales */}
                    {details && details.charges.length > 0 && (
                        <View className="gap-2">
                            <Text className="text-white/40 text-xs uppercase tracking-wider font-semibold">
                                Cash Sales
                            </Text>
                            {details.charges.map((charge) => (
                                <View
                                    key={charge.id}
                                    className="rounded-xl p-3 flex-row items-center justify-between"
                                    style={{ backgroundColor: "#1e1e28" }}
                                >
                                    <View>
                                        <Text className="text-white font-medium text-sm">
                                            {charge.refund_amount ? "Refund" : "Cash Sale"}
                                        </Text>
                                        <Text className="text-white/40 text-xs">
                                            Order #{charge.order_id}
                                        </Text>
                                    </View>
                                    <View className="items-end">
                                        <Text
                                            className="font-bold"
                                            style={{
                                                color: charge.refund_amount ? "#f87171" : "#4ade80",
                                            }}
                                        >
                                            {charge.refund_amount
                                                ? `−${formatCents(charge.refund_amount)}`
                                                : `+${formatCents(charge.total)}`}
                                        </Text>
                                        <Text className="text-white/40 text-xs">
                                            {formatTimestamp(String(charge.created_at))}
                                        </Text>
                                    </View>
                                </View>
                            ))}
                        </View>
                    )}

                    {details &&
                        details.transactions.length === 0 &&
                        details.charges.length === 0 && (
                            <Text className="text-white/30 text-sm text-center py-2">
                                No activity recorded for this session.
                            </Text>
                        )}
                </>
            )}
            </View>
            )}
        </View>
    );
}
