import React, { useState, useEffect } from "react";
import { View, Text, TouchableOpacity, ActivityIndicator, Switch, Alert } from "react-native";
import { startOfDay, isSameDay, addDays, subDays } from "date-fns";
import { Plus, Minus } from "iconoir-react-native";

import useCashStore, { PastSession } from "@zorgo/native/store/CashStore";
import { useLocationStore } from "@zorgo/universal/store/LocationStore";
import BrandingStore from "@zorgo/universal/store/BrandingStore";

import { DayNavigation } from "./cash/DayNavigation";
import { DrawerStatusBanner } from "./cash/DrawerStatusBanner";
import { SessionSummaryCard } from "./cash/SessionSummaryCard";
import { PastDaySessionCard } from "./cash/PastDaySessionCard";
import { OpenDrawerModal } from "./cash/OpenDrawerModal";
import { CloseDrawerModal } from "./cash/CloseDrawerModal";
import { AmountModal } from "./cash/AmountModal";
import { DatePickerModal } from "./cash/DatePickerModal";

const CashManagementPage = () => {
    const locationId = useLocationStore((s) => s.selectedLocation?.location_id);
    const primaryColor = BrandingStore((state) => state.branding?.primary_color);
    const primaryText = BrandingStore((state) => state.branding?.primary_text);

    const activeSessionId = useCashStore((s) => s.activeSessionId);
    const startingCash = useCashStore((s) => s.startingCash);
    const openedAt = useCashStore((s) => s.openedAt);
    const drawerTransactions = useCashStore((s) => s.drawerTransactions);
    const defaultStartingCash = useCashStore((s) => s.defaultStartingCash);

    const getExpectedCash = useCashStore((s) => s.getExpectedCash);
    const getCashSalesTotal = useCashStore((s) => s.getCashSalesTotal);
    const getDepositTotal = useCashStore((s) => s.getDepositTotal);
    const getWithdrawalTotal = useCashStore((s) => s.getWithdrawalTotal);

    const openSession = useCashStore((s) => s.openSession);
    const closeSession = useCashStore((s) => s.closeSession);
    const setActualCash = useCashStore((s) => s.setActualCash);
    const recordDeposit = useCashStore((s) => s.recordDeposit);
    const recordWithdrawal = useCashStore((s) => s.recordWithdrawal);
    const setDefaultStartingCash = useCashStore((s) => s.setDefaultStartingCash);
    const cashSessionsEnabled = useCashStore((s) => s.cashSessionsEnabled);
    const setCashSessionsEnabled = useCashStore((s) => s.setCashSessionsEnabled);
    const fetchSessionsForDate = useCashStore((s) => s.fetchSessionsForDate);

    const today = startOfDay(new Date());
    const [viewingDate, setViewingDate] = useState(today);
    const [pastDaySessions, setPastDaySessions] = useState<PastSession[]>([]);
    const [pastDayLoading, setPastDayLoading] = useState(false);

    const [showOpenModal, setShowOpenModal] = useState(false);
    const [showCloseModal, setShowCloseModal] = useState(false);
    const [showDepositModal, setShowDepositModal] = useState(false);
    const [showWithdrawalModal, setShowWithdrawalModal] = useState(false);
    const [showDatePicker, setShowDatePicker] = useState(false);
    const [showDefaultCashModal, setShowDefaultCashModal] = useState(false);
    const [actionLoading, setActionLoading] = useState(false);

    const isViewingToday = isSameDay(viewingDate, today);
    const isOpen = !!activeSessionId;

    // Fetch closed sessions for the viewed date (including today, to show sessions closed earlier)
    useEffect(() => {
        setPastDayLoading(true);
        fetchSessionsForDate(viewingDate)
            .then(setPastDaySessions)
            .catch((e) => console.error("[CashManagementPage] fetchSessionsForDate error:", e))
            .finally(() => setPastDayLoading(false));
    }, [viewingDate]);

    const handleOpenSession = async (startingCashAmount: number) => {
        if (!locationId) return;
        setActionLoading(true);
        try {
            await openSession(locationId, startingCashAmount);
            setShowOpenModal(false);
        } catch (e) {
            Alert.alert("Error", e instanceof Error ? e.message : "Failed to open session.");
        } finally {
            setActionLoading(false);
        }
    };

    const handleCloseSession = async (actualCashAmount: number) => {
        setActionLoading(true);
        try {
            setActualCash(actualCashAmount);
            await closeSession();
            setShowCloseModal(false);
        } catch (e) {
            Alert.alert("Error", e instanceof Error ? e.message : "Failed to close session.");
        } finally {
            setActionLoading(false);
        }
    };

    const handleDeposit = async (amount: number, note: string) => {
        setActionLoading(true);
        try {
            await recordDeposit(amount, note || undefined);
            setShowDepositModal(false);
        } catch (e) {
            Alert.alert("Error", e instanceof Error ? e.message : "Failed to record deposit.");
        } finally {
            setActionLoading(false);
        }
    };

    const handleWithdrawal = async (amount: number, note: string) => {
        setActionLoading(true);
        try {
            await recordWithdrawal(amount, note || undefined);
            setShowWithdrawalModal(false);
        } catch (e) {
            Alert.alert("Error", e instanceof Error ? e.message : "Failed to record withdrawal.");
        } finally {
            setActionLoading(false);
        }
    };

    const handleSetDefaultCash = (amount: number) => {
        setDefaultStartingCash(amount);
        setShowDefaultCashModal(false);
    };

    return (
        <View className="flex flex-col w-full gap-6">
            <Text className="text-white text-4xl font-bold">Cash Management</Text>

            <View
                className="flex-row items-center justify-between p-4 rounded-xl"
                style={{ backgroundColor: "#2a2a34" }}
            >
                <View className="flex-1 mr-4">
                    <Text className="text-white text-base font-semibold">Require Cash Session</Text>
                    <Text className="text-white/40 text-sm mt-0.5">
                        When disabled, payments proceed without an open drawer
                    </Text>
                </View>
                <Switch
                    value={cashSessionsEnabled}
                    onValueChange={setCashSessionsEnabled}
                    trackColor={{ false: "#3a3a44", true: primaryColor ?? "#4CAF50" }}
                    thumbColor="white"
                />
            </View>

            <DayNavigation
                viewingDate={viewingDate}
                onPrev={() => setViewingDate(subDays(viewingDate, 1))}
                onNext={() => setViewingDate(addDays(viewingDate, 1))}
                onPickDate={() => setShowDatePicker(true)}
            />

            {isViewingToday ? (
                <>
                    <DrawerStatusBanner
                        isOpen={isOpen}
                        openedAt={openedAt}
                        defaultStartingCash={defaultStartingCash}
                        onOpenDrawer={() => setShowOpenModal(true)}
                        onCloseDrawer={() => setShowCloseModal(true)}
                        onEditDefaultCash={() => setShowDefaultCashModal(true)}
                    />

                    {isOpen && (
                        <>
                            <SessionSummaryCard
                                startingCash={startingCash ?? 0}
                                cashSalesTotal={getCashSalesTotal()}
                                depositTotal={getDepositTotal()}
                                withdrawalTotal={getWithdrawalTotal()}
                                expectedCash={getExpectedCash()}
                                transactions={drawerTransactions}
                            />

                            <View className="flex-row gap-3">
                                <TouchableOpacity
                                    onPress={() => setShowDepositModal(true)}
                                    className="flex-1 rounded-xl p-4 flex-row items-center justify-center gap-2"
                                    style={{ backgroundColor: primaryColor }}
                                    activeOpacity={0.85}
                                >
                                    <Plus color={primaryText} width={20} height={20} />
                                    <Text
                                        className="text-lg font-bold"
                                        style={{ color: primaryText }}
                                    >
                                        Deposit
                                    </Text>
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
                        </>
                    )}

                    {/* Show closed sessions from earlier today */}
                    {pastDaySessions.length > 0 && (
                        <View className="gap-4 mb-8">
                            <Text className="text-white/40 text-sm font-semibold uppercase tracking-wider">
                                Earlier Today
                            </Text>
                            {pastDaySessions.map((session) => (
                                <PastDaySessionCard key={session.id} session={session} initiallyExpanded={false} />
                            ))}
                        </View>
                    )}
                </>
            ) : (
                <View className="gap-4 mb-8">
                    {pastDayLoading ? (
                        <View className="items-center py-12">
                            <ActivityIndicator color="white" size="large" />
                        </View>
                    ) : pastDaySessions.length === 0 ? (
                        <View
                            className="p-6 rounded-xl items-center"
                            style={{ backgroundColor: "#2a2a34" }}
                        >
                            <Text className="text-white/40 text-base text-center">
                                No sessions recorded for this day.
                            </Text>
                        </View>
                    ) : (
                        pastDaySessions.map((session) => (
                            <PastDaySessionCard key={session.id} session={session} />
                        ))
                    )}
                </View>
            )}

            {/* Modals */}
            <OpenDrawerModal
                visible={showOpenModal}
                defaultAmount={defaultStartingCash}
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

            <AmountModal
                visible={showDefaultCashModal}
                title="Default Starting Cash"
                confirmLabel="Save"
                onConfirm={handleSetDefaultCash}
                onClose={() => setShowDefaultCashModal(false)}
                loading={false}
                showNote={false}
            />

            <DatePickerModal
                visible={showDatePicker}
                selectedDate={viewingDate}
                onSelect={setViewingDate}
                onClose={() => setShowDatePicker(false)}
            />
        </View>
    );
};

export default CashManagementPage;
