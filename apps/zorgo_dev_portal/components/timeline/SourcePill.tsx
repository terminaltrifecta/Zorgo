import { getRandomColor } from "@zorgo";
import type { Source } from "@/lib/events";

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
    const color = source === "test" ? "rgba(255,255,255,0.4)" : getRandomColor(source);
    return (
        <span
            style={{ color }}
            className="inline-flex items-center rounded-full border border-faintWhite/40 px-2 py-1 font-mono text-xs uppercase tracking-wide"
        >
            {LABEL[source]}
        </span>
    );
}
