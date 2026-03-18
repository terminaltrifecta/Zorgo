import { create } from "zustand";
import { supabase } from "../utils/supabase";
import type { Charge } from "../../universal/interfaces";

interface DrawerTransaction {
    id: number;
    sessionId: number;
    amount: number; // always positive, cents
    type: "deposit" | "withdrawal";
    note?: string;
    createdAt: string;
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
    fetchActiveCharges: (openedAt: string) => Promise<void>;
    appendCharge: (charge: Charge) => void;
    updateCharge: (charge: Charge) => void;
    recordDeposit: (amount: number, note?: string) => Promise<void>;
    recordWithdrawal: (amount: number, note?: string) => Promise<void>;
    setActualCash: (amount: number) => void;
    openSession: (locationId: number, startingCash: number) => Promise<void>;
    closeSession: () => Promise<void>;
    _reset: () => void;
}

const DEFAULT_STATE = {
    activeSessionId: null,
    locationId: null,
    startingCash: null,
    openedAt: null,
    activeCharges: [],
    drawerTransactions: [],
    actualCash: null,
};

const useCashStore = create<CashStoreState>()((set, get) => ({
    ...DEFAULT_STATE,

    // --- Computed getters ---

    getDepositTotal: () =>
        get()
            .drawerTransactions.filter((t) => t.type === "deposit")
            .reduce((sum, t) => sum + t.amount, 0),

    getWithdrawalTotal: () =>
        get()
            .drawerTransactions.filter((t) => t.type === "withdrawal")
            .reduce((sum, t) => sum + t.amount, 0),

    // Completed cash sales (no refund) within session
    getCashSalesTotal: () =>
        get()
            .activeCharges.filter(
                (c) => c.payment_method === "cash" && !c.refund_amount
            )
            .reduce((sum, c) => sum + c.total, 0),

    // Cash refunds within session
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

        // Fetch drawer transactions for this session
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

        await get().fetchActiveCharges(session.opened_at);
    },

    // Fetches all charges created at or after the session opened.
    // No payment_method filter — all charges are stored; getters filter to cash.
    fetchActiveCharges: async (openedAt: string) => {
        const { data: charges, error } = await supabase
            .from("charges")
            .select("*")
            .gte("created_at", openedAt)
            .order("created_at", { ascending: true });

        if (error) {
            console.error("[CashStore] fetchActiveCharges error:", error);
            return;
        }

        set({ activeCharges: charges ?? [] });
    },

    // Call this after a new charge is created elsewhere in the app
    appendCharge: (charge: Charge) => {
        set((state) => ({ activeCharges: [...state.activeCharges, charge] }));
    },

    // Call this after a refund is applied to an existing charge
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

        const { data, error } = await supabase
            .from("drawer_transactions")
            .insert({ session_id: activeSessionId, amount, type: "deposit", note: note ?? null })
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
                    createdAt: data.created_at,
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

        const { data, error } = await supabase
            .from("drawer_transactions")
            .insert({ session_id: activeSessionId, amount, type: "withdrawal", note: note ?? null })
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
                    createdAt: data.created_at,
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
    },

    closeSession: async () => {
        const { activeSessionId, actualCash } = get();
        if (!activeSessionId) {
            console.warn("[CashStore] closeSession called with no active session");
            return;
        }

        const expectedCash = get().getExpectedCash();
        const variance = get().getVariance();

        const { error } = await supabase
            .from("drawer_sessions")
            .update({
                status: "closed",
                closed_at: new Date().toISOString(),
                expected_cash_amount: expectedCash,
                actual_cash_amount: actualCash,
                variance_amount: variance,
            })
            .eq("id", activeSessionId);

        if (error) {
            console.error("[CashStore] closeSession error:", error);
            return;
        }

        get()._reset();
    },

    _reset: () => set(DEFAULT_STATE),
}));

export default useCashStore;