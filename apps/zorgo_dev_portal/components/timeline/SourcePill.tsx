import type { Source } from "@/lib/events";

const TEXT: Record<Source, string> = {
    gateway: "text-source-gateway",
    main_service: "text-source-main_service",
    agent_service: "text-source-agent_service",
    background_workers: "text-source-background_workers",
    pos: "text-source-pos",
    kds: "text-source-kds",
    kiosk: "text-source-kiosk",
    site: "text-source-site",
    test: "text-white/60",
};

const LABEL: Record<Source, string> = {
    gateway: "gateway",
    main_service: "main",
    agent_service: "agent",
    background_workers: "worker",
    pos: "POS",
    kds: "KDS",
    kiosk: "kiosk",
    site: "site",
    test: "test",
};

/** Subtle source accent. Color carries identity; the pill itself stays quiet. */
export function SourcePill({ source }: { source: Source }) {
    return (
        <span
            className={`inline-flex items-center rounded-full border border-faintWhite/40 px-2 py-1 font-mono text-xs uppercase tracking-wide ${TEXT[source]}`}
        >
            {LABEL[source]}
        </span>
    );
}
