"use client";

import { useCallback, useEffect, useMemo } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { FilterAxis, FilterValues } from "./types";

const STORAGE_PREFIX = "devportal.filter:";

function readFromSearch(sp: URLSearchParams, axes: FilterAxis[]): FilterValues {
    const out: FilterValues = {};
    for (const axis of axes) {
        const v = sp.get(axis.key);
        if (v !== null) out[axis.key] = v;
    }
    return out;
}

/**
 * URL-synced filter state with optional sessionStorage persistence for `persist: true` axes.
 * Scope filters (franchise, location) persist across navigation; transient ones reset.
 */
export function useFilters(axes: FilterAxis[]) {
    const router = useRouter();
    const pathname = usePathname();
    const sp = useSearchParams();

    const values = useMemo(
        () => readFromSearch(new URLSearchParams(sp.toString()), axes),
        [sp, axes],
    );

    // Hydrate persisted axes on mount if URL doesn't already specify them.
    useEffect(() => {
        if (typeof window === "undefined") return;
        const next = new URLSearchParams(sp.toString());
        let mutated = false;
        for (const axis of axes) {
            if (!axis.persist) continue;
            if (next.has(axis.key)) continue;
            const stored = sessionStorage.getItem(STORAGE_PREFIX + axis.key);
            if (stored) {
                next.set(axis.key, stored);
                mutated = true;
            }
        }
        if (mutated) {
            router.replace(`${pathname}?${next.toString()}`, { scroll: false });
        }
        // mount-only; deliberate
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const setValue = useCallback(
        (key: string, value: string | null) => {
            const next = new URLSearchParams(sp.toString());
            if (value == null || value === "") next.delete(key);
            else next.set(key, value);

            const axis = axes.find((a) => a.key === key);
            if (axis?.persist && typeof window !== "undefined") {
                if (next.has(key))
                    sessionStorage.setItem(STORAGE_PREFIX + key, next.get(key)!);
                else sessionStorage.removeItem(STORAGE_PREFIX + key);
            }
            router.replace(`${pathname}?${next.toString()}`, { scroll: false });
        },
        [sp, axes, pathname, router],
    );

    const clearAll = useCallback(() => {
        const next = new URLSearchParams();
        if (typeof window !== "undefined") {
            for (const axis of axes) {
                if (axis.persist) sessionStorage.removeItem(STORAGE_PREFIX + axis.key);
            }
        }
        router.replace(`${pathname}?${next.toString()}`, { scroll: false });
    }, [axes, pathname, router]);

    return { values, setValue, clearAll };
}
