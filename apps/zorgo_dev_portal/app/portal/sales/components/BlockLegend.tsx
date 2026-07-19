import { BLOCK_UNSCANNED_COLOR, BLOCK_OPPORTUNITY_COLOR, BLOCK_ACQUISITION_COLOR } from "@zorgo";

const ENTRIES = [
    { color: BLOCK_UNSCANNED_COLOR, label: "Unscanned" },
    { color: BLOCK_OPPORTUNITY_COLOR, label: "Opportunity (deeper = more open leads)" },
    { color: BLOCK_ACQUISITION_COLOR, label: "Acquired (deeper = more won/customers)" },
];

export function BlockLegend() {
    return (
        <div className="absolute bottom-3 left-3 flex flex-col gap-1.5 rounded-xl border border-white/15 bg-darkerBg/90 px-3 py-2 text-xs text-white/70">
            {ENTRIES.map(({ color, label }) => (
                <div key={label} className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
                    <span>{label}</span>
                </div>
            ))}
        </div>
    );
}
