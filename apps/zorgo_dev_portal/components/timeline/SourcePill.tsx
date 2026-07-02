import { getRandomColor } from "@zorgo";
import type { Source } from "@/lib/events";

/** Subtle source accent. Color carries identity; the pill itself stays quiet. */
export function SourcePill({ source }: { source: Source }) {
    const color = getRandomColor(source);
    return (
        <span
            style={{ color }}
            className="inline-flex items-center rounded-full border border-faintWhite/40 px-2 py-1 font-mono text-xs uppercase tracking-wide"
        >
            {source.replace(/_/g, " ")}
        </span>
    );
}
