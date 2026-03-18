import React, { useState } from "react";
import {
    View,
    Text,
    TouchableOpacity,
    Modal,
    TextInput,
    ScrollView,
    KeyboardAvoidingView,
    Platform,
    ActivityIndicator,
} from "react-native";
import useCashStore from "@zorgo/native/store/CashStore";
import { useLocationStore } from "@zorgo/universal/store/LocationStore";
import {
    Lock,
    LockSlash,
    Plus,
    Minus,
    Xmark,
    ArrowRight,
} from "iconoir-react-native";

// ---------- helpers ----------

function formatCents(cents: number): string {
    const sign = cents < 0 ? "-" : "";
    return `${sign}$${(Math.abs(cents) / 100).toFixed(2)}`;
}

function filterNumericInput(text: string): string {
    const cleaned = text.replace(/[^0-9.]/g, "");
    const parts = cleaned.split(".");
    if (parts.length > 2) return parts[0] + "." + parts.slice(1).join("");
    if (parts[1] !== undefined && parts[1].length > 2) {
        return parts[0] + "." + parts[1].slice(0, 2);
    }
    return cleaned;
}

function parseDollarsToCents(input: string): number | null {
    const n = parseFloat(input.replace(/[^0-9.]/g, ""));
    if (isNaN(n) || n < 0) return null;
    return Math.round(n * 100);
}

function formatTimestamp(iso: string): string {
    const d = new Date(iso);
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

// ---------- sub-components ----------

function SummaryRow({
    label,
    value,
    highlight,
}: {
    label: string;
    value: string;
    highlight?: boolean;
}) {
    return (
        <View className="flex-row justify-between items-center py-2 border-b border-white/10">
            <Text
                className={`text-lg ${highlight ? "text-white font-bold" : "text-white/60"}`}
            >
                {label}
            </Text>
            <Text
                className={`text-lg ${highlight ? "text-white font-bold" : "text-white/80"}`}
            >
                {value}
            </Text>
        </View>
    );
}

// Modal for entering a dollar amount + optional note
function AmountModal({
    visible,
    title,
    confirmLabel,
    onConfirm,
    onClose,
    loading,
}: {
    visible: boolean;
    title: string;
    confirmLabel: string;
    onConfirm: (amount: number, note: string) => void;
    onClose: () => void;
    loading: boolean;
}) {
    const [amountInput, setAmountInput] = useState("");
    const [note, setNote] = useState("");

    const cents = parseDollarsToCents(amountInput);
    const valid = cents !== null && cents > 0;

    function handleConfirm() {
        if (!valid || cents === null) return;
        onConfirm(cents, note.trim());
        setAmountInput("");
        setNote("");
    }

    return (
        <Modal visible={visible} transparent animationType="fade">
            <KeyboardAvoidingView
                behavior={Platform.OS === "ios" ? "padding" : "height"}
                className="flex-1 justify-center items-center"
                style={{ backgroundColor: "rgba(0,0,0,0.6)" }}
            >
                <View
                    className="w-96 rounded-2xl p-6 gap-4"
                    style={{ backgroundColor: "#2a2a34" }}
                >
                    <View className="flex-row justify-between items-center">
                        <Text className="text-white text-2xl font-bold">{title}</Text>
                        <TouchableOpacity onPress={onClose}>
                            <Xmark color="white" width={24} height={24} />
                        </TouchableOpacity>
                    </View>

                    <View className="gap-2">
                        <Text className="text-white/60 text-sm">Amount</Text>
                        <TextInput
                            className="rounded-xl px-4 py-3 text-white text-xl"
                            style={{ backgroundColor: "#1e1e28" }}
                            keyboardType="decimal-pad"
                            placeholder="0.00"
                            placeholderTextColor="#ffffff40"
                            value={amountInput}
                            onChangeText={(t) => setAmountInput(filterNumericInput(t))}
                            autoFocus
                        />
                    </View>

                    <View className="gap-2">
                        <Text className="text-white/60 text-sm">Note (optional)</Text>
                        <TextInput
                            className="rounded-xl px-4 py-3 text-white"
                            style={{ backgroundColor: "#1e1e28" }}
                            placeholder="Add a note..."
                            placeholderTextColor="#ffffff40"
                            value={note}
                            onChangeText={setNote}
                        />
                    </View>

                    <TouchableOpacity
                        onPress={handleConfirm}
                        disabled={!valid || loading}
                        className={`rounded-xl p-4 items-center ${valid && !loading ? "bg-primary" : "bg-white/10"}`}
                    >
                        {loading ? (
                            <ActivityIndicator color="white" />
                        ) : (
                            <Text className="text-white text-lg font-bold">
                                {confirmLabel}
                            </Text>
                        )}
                    </TouchableOpacity>
                </View>
            </KeyboardAvoidingView>
        </Modal>
    );
}

// Modal for opening a new drawer session
function OpenDrawerModal({
    visible,
    onConfirm,
    onClose,
    loading,
}: {
    visible: boolean;
    onConfirm: (startingCash: number) => void;
    onClose: () => void;
    loading: boolean;
}) {
    const [amountInput, setAmountInput] = useState("");
    const cents = parseDollarsToCents(amountInput);
    const valid = cents !== null && cents >= 0;

    function handleConfirm() {
        if (!valid || cents === null) return;
        onConfirm(cents);
        setAmountInput("");
    }

    return (
        <Modal visible={visible} transparent animationType="fade">
            <KeyboardAvoidingView
                behavior={Platform.OS === "ios" ? "padding" : "height"}
                className="flex-1 justify-center items-center"
                style={{ backgroundColor: "rgba(0,0,0,0.6)" }}
            >
                <View
                    className="w-96 rounded-2xl p-6 gap-4"
                    style={{ backgroundColor: "#2a2a34" }}
                >
                    <View className="flex-row justify-between items-center">
                        <Text className="text-white text-2xl font-bold">Open Drawer</Text>
                        <TouchableOpacity onPress={onClose}>
                            <Xmark color="white" width={24} height={24} />
                        </TouchableOpacity>
                    </View>

                    <Text className="text-white/60">
                        Enter the starting cash amount for this session.
                    </Text>

                    <View className="gap-2">
                        <Text className="text-white/60 text-sm">Starting Cash</Text>
                        <TextInput
                            className="rounded-xl px-4 py-3 text-white text-xl"
                            style={{ backgroundColor: "#1e1e28" }}
                            keyboardType="decimal-pad"
                            placeholder="0.00"
                            placeholderTextColor="#ffffff40"
                            value={amountInput}
                            onChangeText={(t) => setAmountInput(filterNumericInput(t))}
                            autoFocus
                        />
                    </View>

                    <TouchableOpacity
                        onPress={handleConfirm}
                        disabled={!valid || loading}
                        className={`rounded-xl p-4 items-center ${valid && !loading ? "bg-primary" : "bg-white/10"}`}
                    >
                        {loading ? (
                            <ActivityIndicator color="white" />
                        ) : (
                            <Text className="text-white text-lg font-bold">Open Drawer</Text>
                        )}
                    </TouchableOpacity>
                </View>
            </KeyboardAvoidingView>
        </Modal>
    );
}

type CloseStep = "count" | "confirm";

// Multi-step modal for closing the drawer
function CloseDrawerModal({
    visible,
    expectedCash,
    onConfirm,
    onClose,
    loading,
}: {
    visible: boolean;
    expectedCash: number;
    onConfirm: (actualCash: number) => void;
    onClose: () => void;
    loading: boolean;
}) {
    const [step, setStep] = useState<CloseStep>("count");
    const [amountInput, setAmountInput] = useState("");

    const cents = parseDollarsToCents(amountInput);
    const valid = cents !== null && cents >= 0;
    const variance = valid && cents !== null ? cents - expectedCash : null;

    function handleNext() {
        if (!valid) return;
        setStep("confirm");
    }

    function handleConfirm() {
        if (cents === null) return;
        onConfirm(cents);
    }

    function handleClose() {
        setStep("count");
        setAmountInput("");
        onClose();
    }

    return (
        <Modal visible={visible} transparent animationType="fade">
            <KeyboardAvoidingView
                behavior={Platform.OS === "ios" ? "padding" : "height"}
                className="flex-1 justify-center items-center"
                style={{ backgroundColor: "rgba(0,0,0,0.6)" }}
            >
                <View
                    className="w-96 rounded-2xl p-6 gap-4"
                    style={{ backgroundColor: "#2a2a34" }}
                >
                    <View className="flex-row justify-between items-center">
                        <Text className="text-white text-2xl font-bold">Close Drawer</Text>
                        <TouchableOpacity onPress={handleClose}>
                            <Xmark color="white" width={24} height={24} />
                        </TouchableOpacity>
                    </View>

                    {step === "count" ? (
                        <>
                            <Text className="text-white/60">
                                Count the cash in the drawer and enter the total below.
                            </Text>

                            <View className="gap-2">
                                <Text className="text-white/60 text-sm">Actual Cash in Drawer</Text>
                                <TextInput
                                    className="rounded-xl px-4 py-3 text-white text-xl"
                                    style={{ backgroundColor: "#1e1e28" }}
                                    keyboardType="decimal-pad"
                                    placeholder="0.00"
                                    placeholderTextColor="#ffffff40"
                                    value={amountInput}
                                    onChangeText={(t) => setAmountInput(filterNumericInput(t))}
                                    autoFocus
                                />
                            </View>

                            <TouchableOpacity
                                onPress={handleNext}
                                disabled={!valid}
                                className={`rounded-xl p-4 flex-row items-center justify-center gap-2 ${valid ? "bg-primary" : "bg-white/10"}`}
                            >
                                <Text className="text-white text-lg font-bold">Next</Text>
                                <ArrowRight color="white" width={20} height={20} />
                            </TouchableOpacity>
                        </>
                    ) : (
                        <>
                            <View className="rounded-xl p-4 gap-3" style={{ backgroundColor: "#1e1e28" }}>
                                <SummaryRow
                                    label="Expected Cash"
                                    value={formatCents(expectedCash)}
                                />
                                <SummaryRow
                                    label="Actual Cash"
                                    value={formatCents(cents ?? 0)}
                                />
                                <View className="flex-row justify-between items-center pt-2">
                                    <Text className="text-white font-bold text-lg">Variance</Text>
                                    <Text
                                        className="text-lg font-bold"
                                        style={{
                                            color:
                                                variance === 0
                                                    ? "#4ade80"
                                                    : variance! > 0
                                                        ? "#4ade80"
                                                        : "#f87171",
                                        }}
                                    >
                                        {variance !== null
                                            ? (variance >= 0 ? "+" : "") + formatCents(variance)
                                            : "—"}
                                    </Text>
                                </View>
                            </View>

                            <Text className="text-white/50 text-sm text-center">
                                This will close the session and save the results to the database.
                            </Text>

                            <View className="flex-row gap-3">
                                <TouchableOpacity
                                    onPress={() => setStep("count")}
                                    className="flex-1 rounded-xl p-4 items-center bg-white/10"
                                >
                                    <Text className="text-white text-lg font-bold">Back</Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    onPress={handleConfirm}
                                    disabled={loading}
                                    className="flex-1 rounded-xl p-4 items-center bg-red-500"
                                >
                                    {loading ? (
                                        <ActivityIndicator color="white" />
                                    ) : (
                                        <Text className="text-white text-lg font-bold">
                                            Close Drawer
                                        </Text>
                                    )}
                                </TouchableOpacity>
                            </View>
                        </>
                    )}
                </View>
            </KeyboardAvoidingView>
        </Modal>
    );
}

// ---------- main component ----------

const CashManagementPage = () => {
    const locationId = useLocationStore((s) => s.selectedLocation?.location_id);

    const activeSessionId = useCashStore((s) => s.activeSessionId);
    const startingCash = useCashStore((s) => s.startingCash);
    const openedAt = useCashStore((s) => s.openedAt);
    const drawerTransactions = useCashStore((s) => s.drawerTransactions);

    const getExpectedCash = useCashStore((s) => s.getExpectedCash);
    const getCashSalesTotal = useCashStore((s) => s.getCashSalesTotal);
    const getDepositTotal = useCashStore((s) => s.getDepositTotal);
    const getWithdrawalTotal = useCashStore((s) => s.getWithdrawalTotal);

    const openSession = useCashStore((s) => s.openSession);
    const closeSession = useCashStore((s) => s.closeSession);
    const setActualCash = useCashStore((s) => s.setActualCash);
    const recordDeposit = useCashStore((s) => s.recordDeposit);
    const recordWithdrawal = useCashStore((s) => s.recordWithdrawal);

    const [showOpenModal, setShowOpenModal] = useState(false);
    const [showCloseModal, setShowCloseModal] = useState(false);
    const [showDepositModal, setShowDepositModal] = useState(false);
    const [showWithdrawalModal, setShowWithdrawalModal] = useState(false);
    const [actionLoading, setActionLoading] = useState(false);

    async function handleOpenSession(startingCashAmount: number) {
        if (!locationId) return;
        setActionLoading(true);
        try {
            await openSession(locationId, startingCashAmount);
        } finally {
            setActionLoading(false);
            setShowOpenModal(false);
        }
    }

    async function handleCloseSession(actualCashAmount: number) {
        setActionLoading(true);
        try {
            setActualCash(actualCashAmount);
            await closeSession();
        } finally {
            setActionLoading(false);
            setShowCloseModal(false);
        }
    }

    async function handleDeposit(amount: number, note: string) {
        setActionLoading(true);
        try {
            await recordDeposit(amount, note || undefined);
        } finally {
            setActionLoading(false);
            setShowDepositModal(false);
        }
    }

    async function handleWithdrawal(amount: number, note: string) {
        setActionLoading(true);
        try {
            await recordWithdrawal(amount, note || undefined);
        } finally {
            setActionLoading(false);
            setShowWithdrawalModal(false);
        }
    }

    const isOpen = !!activeSessionId;

    return (
        <View className="flex flex-col w-full gap-6">
            <Text className="text-white text-4xl font-bold">Cash Management</Text>

            {/* --- Status Banner --- */}
            <View
                className="flex-row items-center gap-3 p-4 rounded-xl"
                style={{ backgroundColor: isOpen ? "#16532a" : "#3b1f1f" }}
            >
                <View className={`w-3 h-3 rounded-full ${isOpen ? "bg-green-400" : "bg-red-400"}`} />
                <View className="flex-1">
                    <Text className="text-white font-bold text-lg">
                        {isOpen ? "Drawer is Open" : "Drawer is Closed"}
                    </Text>
                    {isOpen && openedAt && (
                        <Text className="text-white/60 text-sm">
                            Opened at {new Date(openedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                        </Text>
                    )}
                </View>

                {!isOpen && (
                    <TouchableOpacity
                        onPress={() => setShowOpenModal(true)}
                        className="bg-primary rounded-xl px-5 py-3 flex-row items-center gap-2"
                        activeOpacity={0.85}
                    >
                        <Lock color="white" width={18} height={18} />
                        <Text className="text-white font-bold">Open Drawer</Text>
                    </TouchableOpacity>
                )}
            </View>

            {isOpen && (
                <>
                    {/* --- Cash Summary --- */}
                    <View
                        className="rounded-xl p-5 gap-1"
                        style={{ backgroundColor: "#2a2a34" }}
                    >
                        <Text className="text-white/60 text-sm font-semibold mb-2 uppercase tracking-wider">
                            Session Summary
                        </Text>

                        <SummaryRow
                            label="Starting Cash"
                            value={formatCents(startingCash ?? 0)}
                        />
                        <SummaryRow
                            label="Cash Sales"
                            value={formatCents(getCashSalesTotal())}
                        />
                        <SummaryRow
                            label="Deposits"
                            value={formatCents(getDepositTotal())}
                        />
                        <SummaryRow
                            label="Withdrawals"
                            value={`−${formatCents(getWithdrawalTotal())}`}
                        />

                        <View className="flex-row justify-between items-center pt-3 mt-1 border-t border-white/20">
                            <Text className="text-white text-xl font-bold">Expected Cash</Text>
                            <Text className="text-white text-xl font-bold">
                                {formatCents(getExpectedCash())}
                            </Text>
                        </View>
                    </View>

                    {/* --- Action Buttons --- */}
                    <View className="flex-row gap-3">
                        <TouchableOpacity
                            onPress={() => setShowDepositModal(true)}
                            className="flex-1 bg-primary rounded-xl p-4 flex-row items-center justify-center gap-2"
                            activeOpacity={0.85}
                        >
                            <Plus color="white" width={20} height={20} />
                            <Text className="text-white text-lg font-bold">Deposit</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            onPress={() => setShowWithdrawalModal(true)}
                            className="flex-1 rounded-xl p-4 flex-row items-center justify-center gap-2"
                            style={{ backgroundColor: "#373740" }}
                            activeOpacity={0.85}
                        >
                            <Minus color="white" width={20} height={20} />
                            <Text className="text-white text-lg font-bold">Withdrawal</Text>
                        </TouchableOpacity>
                    </View>

                    {/* --- Transaction History --- */}
                    <View className="gap-3">
                        <Text className="text-white/60 text-xl font-bold">
                            Transactions
                        </Text>

                        {drawerTransactions.length === 0 ? (
                            <View
                                className="p-6 rounded-xl items-center"
                                style={{ backgroundColor: "#2a2a34" }}
                            >
                                <Text className="text-white/40 text-base text-center">
                                    No transactions recorded for this session yet.
                                </Text>
                            </View>
                        ) : (
                            <View className="gap-2">
                                {[...drawerTransactions].reverse().map((tx) => (
                                    <View
                                        key={tx.id}
                                        className="rounded-xl p-4 flex-row items-center justify-between"
                                        style={{ backgroundColor: "#2a2a34" }}
                                    >
                                        <View className="flex-row items-center gap-3">
                                            <View
                                                className={`w-8 h-8 rounded-full items-center justify-center ${tx.type === "deposit" ? "bg-green-500/20" : "bg-red-500/20"}`}
                                            >
                                                {tx.type === "deposit" ? (
                                                    <Plus
                                                        color="#4ade80"
                                                        width={16}
                                                        height={16}
                                                    />
                                                ) : (
                                                    <Minus
                                                        color="#f87171"
                                                        width={16}
                                                        height={16}
                                                    />
                                                )}
                                            </View>
                                            <View>
                                                <Text className="text-white font-semibold capitalize">
                                                    {tx.type}
                                                </Text>
                                                {tx.note ? (
                                                    <Text className="text-white/50 text-sm">
                                                        {tx.note}
                                                    </Text>
                                                ) : null}
                                            </View>
                                        </View>
                                        <View className="items-end">
                                            <Text
                                                className="font-bold text-lg"
                                                style={{
                                                    color:
                                                        tx.type === "deposit"
                                                            ? "#4ade80"
                                                            : "#f87171",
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
                    </View>

                    {/* --- Close Drawer --- */}
                    <TouchableOpacity
                        onPress={() => setShowCloseModal(true)}
                        className="rounded-xl p-4 flex-row items-center justify-center gap-2 mt-2 mb-8"
                        style={{ backgroundColor: "#3b1f1f", borderWidth: 1, borderColor: "#7f1d1d" }}
                        activeOpacity={0.85}
                    >
                        <LockSlash color="#f87171" width={20} height={20} />
                        <Text className="text-red-400 text-lg font-bold">Close Drawer</Text>
                    </TouchableOpacity>
                </>
            )}

            {/* ---------- Modals ---------- */}
            <OpenDrawerModal
                visible={showOpenModal}
                onConfirm={handleOpenSession}
                onClose={() => setShowOpenModal(false)}
                loading={actionLoading}
            />

            <CloseDrawerModal
                visible={showCloseModal}
                expectedCash={getExpectedCash()}
                onConfirm={handleCloseSession}
                onClose={() => setShowCloseModal(false)}
                loading={actionLoading}
            />

            <AmountModal
                visible={showDepositModal}
                title="Record Deposit"
                confirmLabel="Record Deposit"
                onConfirm={handleDeposit}
                onClose={() => setShowDepositModal(false)}
                loading={actionLoading}
            />

            <AmountModal
                visible={showWithdrawalModal}
                title="Record Withdrawal"
                confirmLabel="Record Withdrawal"
                onConfirm={handleWithdrawal}
                onClose={() => setShowWithdrawalModal(false)}
                loading={actionLoading}
            />
        </View>
    );
};

export default CashManagementPage;
