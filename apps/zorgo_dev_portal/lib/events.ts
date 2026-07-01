import type { Severity, Source } from "@zorgo";

export type { Severity, Source };

/** Mirror of the `events` table row. */
export type EventRow = {
    id: number;
    created_at: string; // ISO
    severity: Severity;
    event_name: string;
    source: Source;
    device_id: number | null;
    session_id: string | null;
    request_id: string | null;
    franchise_id: number | null;
    location_id: number | null;
    user_id: string | null;
    payload: Record<string, unknown>;
    stack_trace: string | null;
};
