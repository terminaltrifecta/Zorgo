/** Tailwind class fragment for the small uppercase result/status pill (no size wrapper). */
const BADGE_BASE =
	"text-[10px] font-semibold uppercase shrink-0 rounded px-1.5 py-0.5";

export type ResultBadgeContext = "sync_summary" | "periodic_summary" | "drill";

function isBadResult(result: string): boolean {
	return (
		result === "failure" ||
		result === "timeout" ||
		result === "disconnected"
	);
}

/** Maps API result_or_status (or periodic status) to the same pill colors as before refactor. */
export function resultBadgeClassName(
	result: string,
	context: ResultBadgeContext,
): string {
	if (context === "periodic_summary") {
		const healthy = result === "healthy";
		return `${BADGE_BASE} ${healthy ? "bg-success/15 text-success" : "bg-destructive/10 text-destructive"}`;
	}
	if (context === "sync_summary") {
		const good = result === "success" || result === "recovered";
		return `${BADGE_BASE} ${good ? "bg-success/15 text-success" : isBadResult(result) ? "bg-destructive/10 text-destructive" : "bg-white/15 text-white/80"}`;
	}
	const good =
		result === "success" ||
		result === "recovered" ||
		result === "started" ||
		result === "healthy";
	return `${BADGE_BASE} ${good ? "bg-success/15 text-success" : isBadResult(result) ? "bg-destructive/10 text-destructive" : "bg-white/15 text-white/80"}`;
}
