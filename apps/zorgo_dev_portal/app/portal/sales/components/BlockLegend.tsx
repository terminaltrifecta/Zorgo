import { BLOCK_DISPLAY_STATUSES, BLOCK_DISPLAY_STATUS_COLORS } from "@zorgo";

export function BlockLegend() {
    return (
        <div className="absolute bottom-3 left-3 flex flex-col gap-1.5 rounded-xl border border-white/15 bg-darkerBg/90 px-3 py-2 text-xs text-white/70">
            {BLOCK_DISPLAY_STATUSES.map((status) => (
                <div key={status} className="flex items-center gap-2">
                    <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: BLOCK_DISPLAY_STATUS_COLORS[status] }}
                    />
                    <span className="capitalize">{status}</span>
                </div>
            ))}
        </div>
    );
}
