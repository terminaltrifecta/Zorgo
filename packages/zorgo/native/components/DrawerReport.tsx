import React, { useEffect, useRef } from "react";
import { InteractionManager, Text, View } from "react-native";
import ViewShot from "react-native-view-shot";
import usePrinterStore from "../store/PrinterStore";
import type { DrawerReportData } from "../store/PrinterStore";

function formatCents(cents: number): string {
    const sign = cents < 0 ? "-" : "";
    return `${sign}$${(Math.abs(cents) / 100).toFixed(2)}`;
}

function formatDateTime(iso: string): string {
    if (!iso) return "—";
    const d = new Date(iso);
    return d.toLocaleString([], {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
}

function formatTime(iso: string): string {
    if (!iso) return "—";
    const d = new Date(iso);
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function ReportRow({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
    return (
        <View style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 4, borderBottomWidth: 1, borderColor: "#ddd" }}>
            <Text style={{ fontSize: 12, color: bold ? "#000" : "#444", fontWeight: bold ? "700" : "400" }}>
                {label}
            </Text>
            <Text style={{ fontSize: 12, color: bold ? "#000" : "#444", fontWeight: bold ? "700" : "400" }}>
                {value}
            </Text>
        </View>
    );
}

export default function DrawerReport() {
    const reportRef = useRef<ViewShot>(null!);
    const data = usePrinterStore((s) => s.drawerReportData);

    useEffect(() => {
        usePrinterStore.setState({ drawerReportRef: reportRef });
        return () => {
            usePrinterStore.setState({ drawerReportRef: null });
        };
    }, []);

    useEffect(() => {
        if (!data) return;

        usePrinterStore.setState({ drawerReportRef: reportRef, drawerReportReady: false });

        const timer = setTimeout(() => {
            requestAnimationFrame(() => {
                InteractionManager.runAfterInteractions(() => {
                    usePrinterStore.setState({ drawerReportReady: true });
                });
            });
        }, 300);

        return () => clearTimeout(timer);
    }, [data]);

    if (!data) return null;

    const { session, transactions, charges } = data;

    const cashSalesTotal = charges
        .filter((c) => c.payment_method === "cash" && !c.refund_amount)
        .reduce((s, c) => s + c.total, 0);

    const cashRefundsTotal = charges
        .filter((c) => c.payment_method === "cash" && c.refund_amount)
        .reduce((s, c) => s + (c.refund_amount ?? 0), 0);

    const depositTotal = transactions
        .filter((t) => t.type === "deposit")
        .reduce((s, t) => s + t.amount, 0);

    const withdrawalTotal = transactions
        .filter((t) => t.type === "withdrawal")
        .reduce((s, t) => s + t.amount, 0);

    const variance = session.varianceAmount || (session.actualCashAmount - session.expectedCashAmount);
    const isActive = !session.closedAt;

    return (
        <ViewShot ref={reportRef} options={{ format: "jpg", quality: 0.9 }}>
            <View style={{ width: 280, backgroundColor: "#fff", padding: 16 }}>
                {/* Header */}
                <View style={{ alignItems: "center", marginBottom: 12 }}>
                    <Text style={{ fontSize: 16, fontWeight: "700", color: "#000" }}>
                        DRAWER REPORT
                    </Text>
                    <Text style={{ fontSize: 11, color: "#666", marginTop: 2 }}>
                        {isActive ? "Active Session" : "Closed Session"}
                    </Text>
                    <View style={{ width: "100%", height: 1, backgroundColor: "#000", marginTop: 10 }} />
                </View>

                {/* Session times */}
                <View style={{ marginBottom: 12 }}>
                    <Text style={{ fontSize: 11, color: "#666" }}>Opened: {formatDateTime(session.openedAt)}</Text>
                    {!isActive && (
                        <Text style={{ fontSize: 11, color: "#666" }}>Closed: {formatDateTime(session.closedAt)}</Text>
                    )}
                </View>

                {/* Summary */}
                <View style={{ marginBottom: 14 }}>
                    <Text style={{ fontSize: 12, fontWeight: "700", color: "#000", marginBottom: 6 }}>
                        SUMMARY
                    </Text>
                    <ReportRow label="Starting Cash" value={formatCents(session.startingCashAmount)} />
                    <ReportRow label="Cash Sales" value={formatCents(cashSalesTotal)} />
                    {cashRefundsTotal > 0 && (
                        <ReportRow label="Cash Refunds" value={`-${formatCents(cashRefundsTotal)}`} />
                    )}
                    {depositTotal > 0 && (
                        <ReportRow label="Deposits" value={formatCents(depositTotal)} />
                    )}
                    {withdrawalTotal > 0 && (
                        <ReportRow label="Withdrawals" value={`-${formatCents(withdrawalTotal)}`} />
                    )}
                    <ReportRow label="Expected Cash" value={formatCents(session.expectedCashAmount || (session.startingCashAmount + cashSalesTotal - cashRefundsTotal + depositTotal - withdrawalTotal))} bold />
                    {!isActive && (
                        <>
                            <ReportRow label="Actual Cash" value={formatCents(session.actualCashAmount)} bold />
                            <View style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 4 }}>
                                <Text style={{ fontSize: 12, fontWeight: "700" }}>Variance</Text>
                                <Text style={{ fontSize: 12, fontWeight: "700", color: variance >= 0 ? "#16a34a" : "#dc2626" }}>
                                    {(variance >= 0 ? "+" : "") + formatCents(variance)}
                                </Text>
                            </View>
                        </>
                    )}
                </View>

                {/* Drawer Transactions */}
                {transactions.length > 0 && (
                    <View style={{ marginBottom: 14 }}>
                        <Text style={{ fontSize: 12, fontWeight: "700", color: "#000", marginBottom: 6 }}>
                            DRAWER TRANSACTIONS
                        </Text>
                        {transactions.map((tx) => (
                            <View
                                key={tx.id}
                                style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 3, borderBottomWidth: 1, borderColor: "#eee" }}
                            >
                                <View style={{ flex: 1 }}>
                                    <Text style={{ fontSize: 11, color: "#333", textTransform: "capitalize" }}>
                                        {tx.type}{tx.note ? ` — ${tx.note}` : ""}
                                    </Text>
                                    <Text style={{ fontSize: 10, color: "#999" }}>{formatTime(tx.createdAt)}</Text>
                                </View>
                                <Text style={{ fontSize: 11, fontWeight: "600", color: tx.type === "deposit" ? "#16a34a" : "#dc2626" }}>
                                    {tx.type === "deposit" ? "+" : "-"}{formatCents(tx.amount)}
                                </Text>
                            </View>
                        ))}
                    </View>
                )}

                {/* Cash Sales */}
                {charges.length > 0 && (
                    <View style={{ marginBottom: 14 }}>
                        <Text style={{ fontSize: 12, fontWeight: "700", color: "#000", marginBottom: 6 }}>
                            CASH SALES
                        </Text>
                        {charges.map((charge) => (
                            <View
                                key={charge.id}
                                style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 3, borderBottomWidth: 1, borderColor: "#eee" }}
                            >
                                <View style={{ flex: 1 }}>
                                    <Text style={{ fontSize: 11, color: "#333" }}>
                                        {charge.refund_amount ? "Refund" : "Cash Sale"} — Order #{charge.order_id}
                                    </Text>
                                    <Text style={{ fontSize: 10, color: "#999" }}>
                                        {formatTime(String(charge.created_at))}
                                    </Text>
                                </View>
                                <Text style={{ fontSize: 11, fontWeight: "600", color: charge.refund_amount ? "#dc2626" : "#16a34a" }}>
                                    {charge.refund_amount
                                        ? `-${formatCents(charge.refund_amount)}`
                                        : `+${formatCents(charge.total)}`}
                                </Text>
                            </View>
                        ))}
                    </View>
                )}

                {/* Footer */}
                <View style={{ width: "100%", height: 1, backgroundColor: "#000", marginTop: 4 }} />
                <Text style={{ fontSize: 10, color: "#999", textAlign: "center", marginTop: 8 }}>
                    Zorgo POS — {new Date().toLocaleDateString()}
                </Text>
            </View>
        </ViewShot>
    );
}
