import type { EventRow, Severity, Source } from "./events";

/**
 * Generate hardcoded events at call time (NOT module load) so timestamps stay
 * relative to "now" instead of build/import time.
 * Removed in Pass 4 when real data lands.
 */
export function getSampleEvents(): EventRow[] {
    const now = Date.now();
    const min = (n: number) => new Date(now - n * 60_000).toISOString();
    const events: EventRow[] = [];
    let id = 1;

    // Kitchen sink — covers every payload renderer.
    events.push({
        id: id++,
        created_at: min(0.4),
        severity: "debug",
        event_name: "demo.kitchen_sink",
        source: "agent_service",
        device_id: null,
        session_id: "55555555-5555-5555-5555-555555555555",
        request_id: "abcdef01-2345-6789-abcd-ef0123456789",
        franchise_id: 1,
        location_id: 1,
        user_id: "11111111-1111-1111-1111-111111111111",
        payload: {
            uuidField: "deadbeef-cafe-dead-beef-cafedeadbeef",
            timestampField: new Date(now - 10 * 60_000).toISOString(),
            urlField: "https://docs.supabase.com/reference/javascript",
            booleanTrue: true,
            booleanFalse: false,
            nullField: null,
            numberLarge: 12345678,
            moneyField: 99.99,
            enumLike: "ordered",
            arrayOfStrings: ["apple", "banana", "cherry", "date", "elderberry"],
            arrayOfObjects: [
                { id: 1, name: "First", price: 9.99 },
                { id: 2, name: "Second", price: 14.5 },
                { id: 3, name: "Third", price: 22.75 },
            ],
            nested: {
                key1: "value1",
                key2: 42,
                deeper: { note: "rendering recurses cleanly now", flag: true },
            },
        },
        stack_trace: null,
    });

    // Recurring patterns — gives the histogram + grouping work to do.
    const sources: Source[] = ["pos", "main_service", "main_service", "pos", "gateway"];
    const checkKeys = ["printer", "network", "bluetooth", "stripe", "wifi"];
    const tables = ["orders", "customers", "items", "menu", "device_health"];
    const codes = ["23505", "PGRST116", "42P01", "23503"];

    // 20 order.placed at varying intervals (last hour)
    for (let i = 0; i < 20; i++) {
        events.push({
            id: id++,
            created_at: min(i * 3 + Math.random() * 2),
            severity: "info",
            event_name: "order.placed",
            source: i % 2 === 0 ? "main_service" : "pos",
            device_id: 47 + (i % 3),
            session_id: null,
            request_id: crypto.randomUUID(),
            franchise_id: 1,
            location_id: 1 + (i % 2),
            user_id: "11111111-1111-1111-1111-111111111111",
            payload: {
                orderId: 200 + i,
                total: 10 + Math.random() * 80,
                itemCount: 1 + (i % 6),
            },
            stack_trace: null,
        });
    }

    // 15 payment.captured
    for (let i = 0; i < 15; i++) {
        events.push({
            id: id++,
            created_at: min(i * 4 + 1 + Math.random()),
            severity: "info",
            event_name: "payment.captured",
            source: "main_service",
            device_id: 47 + (i % 3),
            session_id: null,
            request_id: crypto.randomUUID(),
            franchise_id: 1,
            location_id: 1,
            user_id: "11111111-1111-1111-1111-111111111111",
            payload: {
                orderId: 200 + i,
                amount: 12 + Math.random() * 60,
                method: i % 4 === 0 ? "cash" : "card",
            },
            stack_trace: null,
        });
    }

    // 12 device.check_failed (will group via groupBy in Pass 4)
    for (let i = 0; i < 12; i++) {
        const check = checkKeys[i % checkKeys.length]!;
        events.push({
            id: id++,
            created_at: min(2 + i * 5 + Math.random() * 3),
            severity: "warn",
            event_name: "device.check_failed",
            source: "pos",
            device_id: 47,
            session_id: null,
            request_id: null,
            franchise_id: 1,
            location_id: 1,
            user_id: null,
            payload: { check_key: check, reason: `${check} probe timeout` },
            stack_trace: null,
        });
    }

    // 5 device.check_recovered (recoveries)
    for (let i = 0; i < 5; i++) {
        const check = checkKeys[i]!;
        events.push({
            id: id++,
            created_at: min(4 + i * 7),
            severity: "info",
            event_name: "device.check_recovered",
            source: "pos",
            device_id: 47,
            session_id: null,
            request_id: null,
            franchise_id: 1,
            location_id: 1,
            user_id: null,
            payload: { check_key: check },
            stack_trace: null,
        });
    }

    // 3 device.status_changed
    events.push(...statusTransitions(now, () => id++));

    // 8 api.supabase_failed (cluster around min 25-35 — visible burst on histogram)
    for (let i = 0; i < 8; i++) {
        const table = tables[i % tables.length]!;
        const code = codes[i % codes.length]!;
        events.push({
            id: id++,
            created_at: min(25 + i * 1.2 + Math.random() * 0.8),
            severity: "error",
            event_name: "api.supabase_failed",
            source: "main_service",
            device_id: null,
            session_id: null,
            request_id: crypto.randomUUID(),
            franchise_id: 1,
            location_id: 1,
            user_id: "11111111-1111-1111-1111-111111111111",
            payload: {
                table,
                op: "insert",
                code,
                message: `duplicate key value violates unique constraint "${table}_pkey"`,
            },
            stack_trace: `Error: duplicate key value violates unique constraint "${table}_pkey"
    at processInsert (/app/lib/utils.ts:${100 + i}:11)
    at async POST /create-${table.slice(0, -1)} (/app/routes/create.ts:44:30)
    at async eval (/app/server.ts:115:5)`,
        });
    }

    // 2 api.unhandled
    events.push({
        id: id++,
        created_at: min(48),
        severity: "error",
        event_name: "api.unhandled",
        source: "gateway",
        device_id: null,
        session_id: null,
        request_id: crypto.randomUUID(),
        franchise_id: null,
        location_id: null,
        user_id: null,
        payload: {
            message: "Cannot read properties of undefined (reading 'id')",
            where: "/webhook/stripe",
        },
        stack_trace: `TypeError: Cannot read properties of undefined (reading 'id')
    at handler (/app/routes/webhook.ts:18:9)
    at next (/app/middleware/auth.ts:24:5)`,
    });
    events.push({
        id: id++,
        created_at: min(52),
        severity: "error",
        event_name: "api.unhandled",
        source: "main_service",
        device_id: null,
        session_id: null,
        request_id: crypto.randomUUID(),
        franchise_id: 1,
        location_id: 1,
        user_id: null,
        payload: { message: "Stripe webhook signature verification failed", where: "/webhook/stripe" },
        stack_trace: null,
    });

    return events.sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at));
}

function statusTransitions(
    now: number,
    nextId: () => number,
): EventRow[] {
    const min = (n: number) => new Date(now - n * 60_000).toISOString();
    const make = (
        offset: number,
        sev: Severity,
        from: string | null,
        to: string,
        reason: string | null,
    ): EventRow => ({
        id: nextId(),
        created_at: min(offset),
        severity: sev,
        event_name: "device.status_changed",
        source: "pos",
        device_id: 47,
        session_id: null,
        request_id: null,
        franchise_id: 1,
        location_id: 1,
        user_id: null,
        payload: { from, to, reason },
        stack_trace: null,
    });
    return [
        make(6, "warn", "healthy", "degraded", "printer check failed"),
        make(15, "info", "degraded", "healthy", "printer recovered"),
        make(30, "error", "healthy", "unhealthy", "network + printer both failed"),
    ];
}

