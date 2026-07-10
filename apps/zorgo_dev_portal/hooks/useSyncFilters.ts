"use client";

import { useEffect } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useFilterStore, AXES, type AxisKey } from "@/store/FilterStore";

export function useSyncFilters() {
    const searchParams = useSearchParams();
    const pathname = usePathname();
    const router = useRouter();
    const values = useFilterStore((s) => s.values);
    const setValue = useFilterStore((s) => s.setValue);

    // URL → store: reactive, clears axes absent from URL
    useEffect(() => {
        Object.keys(AXES).forEach((k) => {
            setValue(k as AxisKey, searchParams.get(k) ?? undefined);
        });
    }, [searchParams]);

    // store → URL: replace when store diverges from URL
    useEffect(() => {
        const params = new URLSearchParams(searchParams.toString());
        Object.keys(AXES).forEach((k) => params.delete(k));
        Object.entries(values).forEach(([k, v]) => { if (v) params.set(k, v); });
        const next = params.toString();
        if (next !== searchParams.toString()) {
            router.replace(`${pathname}${next ? `?${next}` : ""}`, { scroll: false });
        }
    }, [values]);
}
