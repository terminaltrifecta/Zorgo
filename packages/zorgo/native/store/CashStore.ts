import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { startOfDay, endOfDay } from "date-fns";
import { supabase } from "../utils/supabase";
import { trackPosTelemetry } from "../../universal/utils/trackPosTelemetry";
import type { Charge } from "../../universal/interfaces";

const PAST_SESSIONS_PAGE_SIZE = 10;

interface DrawerTransaction {
    id: number;
    sessionId: number;
    amount: number; // always positive, cents
    type: "deposit" | "withdrawal";
    note?: string;
    createdAt: string;
}

export interface PastSession {
    id: number;
    locationId: number;
    status: "closed";
    startingCashAmount: number;
    openedAt: string;
    closedAt: string;
    expectedCashAmount: number;
    actualCashAmount: number;
    varianceAmount: number;
}

export interface PastSessionDetails {
    transactions: DrawerTransaction[];
    charges: Charge[];
}

interface CashStoreState {
    // --- Session identity ---
    activeSessionId: number | null;
    locationId: number | null;
    startingCash: number | null;
    openedAt: string | null;

    // --- All charges within session timeframe ---
    activeCharges: Charge[];

    // --- Manual cash movements ---
    drawerTransactions: DrawerTransaction[];

    // --- Close flow ---
    actualCash: number | null;

    // --- Past sessions ---
    pastSessions: PastSession[];
    pastSessionsPage: number;
    pastSessionsHasMore: boolean;
    pastSessionsLoading: boolean;

    // --- Persisted settings ---
    defaultStartingCash: number;
    cashSessionsEnabled: boolean;

    // --- Computed getters ---
    getDepositTotal: () => number;
    getWithdrawalTotal: () => number;
    getCashSalesTotal: () => number;
    getCashRefundsTotal: () => number;
    getExpectedCash: () => number;
    getVariance: () => number | null;

    // --- Actions ---
    initialize: (locationId: number) => Promise<void>;
    fetchCurrentSession: (locationId: number) => Promise<void>;
    fetchActiveCharges: (sessionId: number) => Promise<void>;
    appendCharge: (charge: Charge) => void;
    updateCharge: (charge: Charge) => void;
    recordDeposit: (amount: number, note?: string) => Promise<void>;
    recordWithdrawal: (amount: number, note?: string) => Promise<void>;
    setActualCash: (amount: number) => void;
    openSession: (locationId: number, startingCash: number) => Promise<void>;
    closeSession: () => Promise<void>;
    fetchPastSessions: (page: number) => Promise<void>;
    fetchSessionsForDate: (date: Date) => Promise<PastSession[]>;
    fetchSessionDetails: (sessionId: number) => Promise<PastSessionDetails>;
    setDefaultStartingCash: (amount: number) => void;
    setCashSessionsEnabled: (enabled: boolean) => void;
    _reset: () => void;
}

const TRANSIENT_DEFAULT = {
    activeSessionId: null,
    locationId: null,
    startingCash: null,
    openedAt: null,
    activeCharges: [],
    drawerTransactions: [],
    actualCash: null,
    pastSessions: [],
    pastSessionsPage: 0,
    pastSessionsHasMore: false,
    pastSessionsLoading: false,
};

const useCashStore = create<CashStoreState>()(
    persist(
        (set, get) => ({
            ...TRANSIENT_DEFAULT,
            defaultStartingCash: 0,
            cashSessionsEnabled: true,

            // --- Computed getters ---

            getDepositTotal: () =>
                get()
                    .drawerTransactions.filter((t) => t.type === "deposit")
                    .reduce((sum, t) => sum + t.amount, 0),

            getWithdrawalTotal: () =>
                get()
                    .drawerTransactions.filter((t) => t.type === "withdrawal")
                    .reduce((sum, t) => sum + t.amount, 0),

            getCashSalesTotal: () =>
                get()
                    .activeCharges.filter(
                        (c) => c.payment_method === "cash" && !c.refund_amount
                    )
                    .reduce((sum, c) => sum + c.total, 0),

            getCashRefundsTotal: () =>
                get()
                    .activeCharges.filter(
                        (c) => c.payment_method === "cash" && c.refund_amount
                    )
                    .reduce((sum, c) => sum + (c.refund_amount ?? 0), 0),

            getExpectedCash: () => {
                const { startingCash } = get();
                if (startingCash === null) return 0;
                return (
                    startingCash +
                    get().getCashSalesTotal() -
                    get().getCashRefundsTotal() +
                    get().getDepositTotal() -
                    get().getWithdrawalTotal()
                );
            },

            getVariance: () => {
                const { actualCash } = get();
                if (actualCash === null) return null;
                return actualCash - get().getExpectedCash();
            },

            // --- Actions ---

            initialize: async (locationId: number) => {
                set({ locationId });
                await get().fetchCurrentSession(locationId);
                await get().fetchPastSessions(0);
            },

            fetchCurrentSession: async (locationId: number) => {
                const { data: session, error } = await supabase
                    .from("drawer_sessions")
                    .select("*")
                    .eq("location_id", locationId)
                    .eq("status", "open")
                    .order("opened_at", { ascending: false })
                    .maybeSingle();

                if (error) {
                    console.error("[CashStore] fetchCurrentSession error:", error);
                    return;
                }

                if (!session) return;

                const { data: transactions, error: txError } = await supabase
                    .from("drawer_transactions")
                    .select("*")
                    .eq("session_id", session.id)
                    .order("created_at", { ascending: true });

                if (txError) {
                    console.error("[CashStore] fetchCurrentSession transactions error:", txError);
                }

                set({
                    activeSessionId: session.id,
                    locationId: session.location_id,
                    startingCash: session.starting_cash_amount,
                    openedAt: session.opened_at,
                    drawerTransactions: (transactions ?? []).map((t) => ({
                        id: t.id,
                        sessionId: t.session_id,
                        amount: t.amount,
                        type: t.type,
                        note: t.note ?? undefined,
                        createdAt: t.created_at,
                    })),
                });

                await get().fetchActiveCharges(session.id);
            },

            fetchActiveCharges: async (sessionId: number) => {
                const { data: charges, error } = await supabase
                    .from("charges")
                    .select("*")
                    .eq("drawer_session_id", sessionId)
                    .order("created_at", { ascending: true });

                if (error) {
                    console.error("[CashStore] fetchActiveCharges error:", error);
                    return;
                }

                set({ activeCharges: charges ?? [] });
            },

            appendCharge: (charge: Charge) => {
                set((state) => ({ activeCharges: [...state.activeCharges, charge] }));
            },

            updateCharge: (charge: Charge) => {
                set((state) => ({
                    activeCharges: state.activeCharges.map((c) =>
                        c.id === charge.id ? charge : c
                    ),
                }));
            },

            recordDeposit: async (amount: number, note?: string) => {
                const { activeSessionId } = get();
                if (!activeSessionId) {
                    console.warn("[CashStore] recordDeposit called with no active session");
                    return;
                }

                const now = new Date().toISOString();
                const { data, error } = await supabase
                    .from("drawer_transactions")
                    .insert({ session_id: activeSessionId, amount, type: "deposit", note: note ?? null, created_at: now })
                    .select()
                    .single();

                if (error) {
                    console.error("[CashStore] recordDeposit error:", error, data);
                    return;
                }

                set((state) => ({
                    drawerTransactions: [
                        ...state.drawerTransactions,
                        {
                            id: data.id,
                            sessionId: data.session_id,
                            amount: data.amount,
                            type: data.type,
                            note: data.note ?? undefined,
                            createdAt: data.created_at ?? now,
                        },
                    ],
                }));
            },

            recordWithdrawal: async (amount: number, note?: string) => {
                const { activeSessionId } = get();
                if (!activeSessionId) {
                    console.warn("[CashStore] recordWithdrawal called with no active session");
                    return;
                }

                const now = new Date().toISOString();
                const { data, error } = await supabase
                    .from("drawer_transactions")
                    .insert({ session_id: activeSessionId, amount, type: "withdrawal", note: note ?? null, created_at: now })
                    .select()
                    .single();

                if (error) {
                    console.error("[CashStore] recordWithdrawal error:", error);
                    return;
                }

                set((state) => ({
                    drawerTransactions: [
                        ...state.drawerTransactions,
                        {
                            id: data.id,
                            sessionId: data.session_id,
                            amount: data.amount,
                            type: data.type,
                            note: data.note ?? undefined,
                            createdAt: data.created_at ?? now,
                        },
                    ],
                }));
            },

            setActualCash: (amount: number) => set({ actualCash: amount }),

            openSession: async (locationId: number, startingCash: number) => {
                const { data, error } = await supabase
                    .from("drawer_sessions")
                    .insert({ location_id: locationId, starting_cash_amount: startingCash, status: "open" })
                    .select()
                    .single();

                if (error) {
                    console.error("[CashStore] openSession error:", error);
                    return;
                }

                set({
                    activeSessionId: data.id,
                    locationId: data.location_id,
                    startingCash: data.starting_cash_amount,
                    openedAt: data.opened_at,
                    activeCharges: [],
                    drawerTransactions: [],
                    actualCash: null,
                });
                trackPosTelemetry("cash", "drawer_opened", undefined, {
                    session_id: data.id,
                    location_id: data.location_id,
                    starting_cash: startingCash,
                });
            },

            closeSession: async () => {
                const { activeSessionId } = get();
                if (!activeSessionId) {
                    console.warn("[CashStore] closeSession called with no active session");
                    return;
                }

                const savedLocationId = get().locationId;
                const expectedCash = get().getExpectedCash();
                const variance = get().getVariance();

                const { error } = await supabase
                    .from("drawer_sessions")
                    .update({
                        status: "closed",
                        closed_at: new Date().toISOString(),
                        expected_cash_amount: expectedCash,
                        actual_cash_amount: get().actualCash,
                        variance_amount: variance,
                    })
                    .eq("id", activeSessionId);

                if (error) {
                    console.error("[CashStore] closeSession error:", error);
                    return;
                }

                trackPosTelemetry("cash", "drawer_closed", undefined, {
                    session_id: activeSessionId,
                    ...(savedLocationId != null ? { location_id: savedLocationId } : {}),
                    expected_cash: expectedCash,
                    variance: variance ?? 0,
                });

                get()._reset();

                // Restore locationId so fetchPastSessions works after reset
                if (savedLocationId) {
                    set({ locationId: savedLocationId });
                    await get().fetchPastSessions(0);
                }
            },

            fetchPastSessions: async (page: number) => {
                const { locationId } = get();
                if (!locationId) return;

                set({ pastSessionsLoading: true });

                const from = page * PAST_SESSIONS_PAGE_SIZE;
                const to = from + PAST_SESSIONS_PAGE_SIZE - 1;

                const { data, error, count } = await supabase
                    .from("drawer_sessions")
                    .select("*", { count: "exact" })
                    .eq("location_id", locationId)
                    .eq("status", "closed")
                    .order("opened_at", { ascending: false })
                    .range(from, to);

                if (error) {
                    console.error("[CashStore] fetchPastSessions error:", error);
                    set({ pastSessionsLoading: false });
                    return;
                }

                const sessions: PastSession[] = (data ?? []).map((s) => ({
                    id: s.id,
                    locationId: s.location_id,
                    status: "closed",
                    startingCashAmount: s.starting_cash_amount,
                    openedAt: s.opened_at,
                    closedAt: s.closed_at,
                    expectedCashAmount: s.expected_cash_amount,
                    actualCashAmount: s.actual_cash_amount,
                    varianceAmount: s.variance_amount,
                }));

                const total = count ?? 0;
                set({
                    pastSessions: sessions,
                    pastSessionsPage: page,
                    pastSessionsHasMore: to + 1 < total,
                    pastSessionsLoading: false,
                });
            },

            fetchSessionsForDate: async (date: Date): Promise<PastSession[]> => {
                const { locationId } = get();
                if (!locationId) return [];

                const { data, error } = await supabase
                    .from("drawer_sessions")
                    .select("*")
                    .eq("location_id", locationId)
                    .eq("status", "closed")
                    .gte("opened_at", startOfDay(date).toISOString())
                    .lte("opened_at", endOfDay(date).toISOString())
                    .order("opened_at", { ascending: true });

                if (error) {
                    console.error("[CashStore] fetchSessionsForDate error:", error);
                    return [];
                }

                return (data ?? []).map((s) => ({
                    id: s.id,
                    locationId: s.location_id,
                    status: "closed",
                    startingCashAmount: s.starting_cash_amount,
                    openedAt: s.opened_at,
                    closedAt: s.closed_at,
                    expectedCashAmount: s.expected_cash_amount,
                    actualCashAmount: s.actual_cash_amount,
                    varianceAmount: s.variance_amount,
                }));
            },

            fetchSessionDetails: async (sessionId: number): Promise<PastSessionDetails> => {
                const [{ data: txData, error: txError }, { data: chargeData, error: chargeError }] =
                    await Promise.all([
                        supabase
                            .from("drawer_transactions")
                            .select("*")
                            .eq("session_id", sessionId)
                            .order("created_at", { ascending: true }),
                        supabase
                            .from("charges")
                            .select("*")
                            .eq("drawer_session_id", sessionId)
                            .order("created_at", { ascending: true }),
                    ]);

                if (txError) console.error("[CashStore] fetchSessionDetails tx error:", txError);
                if (chargeError) console.error("[CashStore] fetchSessionDetails charge error:", chargeError);

                const transactions = (txData ?? []).map((t) => ({
                    id: t.id,
                    sessionId: t.session_id,
                    amount: t.amount,
                    type: t.type as "deposit" | "withdrawal",
                    note: t.note ?? undefined,
                    createdAt: t.created_at,
                }));

                return { transactions, charges: chargeData ?? [] };
            },

            setDefaultStartingCash: (amount: number) => set({ defaultStartingCash: amount }),

            setCashSessionsEnabled: (enabled: boolean) => set({ cashSessionsEnabled: enabled }),

            _reset: () => set(TRANSIENT_DEFAULT),
        }),
        {
            name: "cash-store",
            storage: createJSONStorage(() => AsyncStorage),
            partialize: (state) => ({
                defaultStartingCash: state.defaultStartingCash,
                cashSessionsEnabled: state.cashSessionsEnabled,
            }),
        }
    )
);

export default useCashStore;
