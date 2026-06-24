export const DEV_METRICS_TZ = "America/New_York";

export function formatEstDateTime(
	value: string | Date,
	withSeconds = false,
): string {
	const d = typeof value === "string" ? new Date(value) : value;
	if (Number.isNaN(d.getTime())) return "—";
	return d.toLocaleString("en-US", {
		month: "short",
		day: "numeric",
		hour: "numeric",
		minute: "2-digit",
		...(withSeconds ? { second: "2-digit" } : {}),
		timeZone: DEV_METRICS_TZ,
		timeZoneName: "short",
	});
}

/** Shared shell classes for developer metrics page (backgroundBlack + white text). */
export const devShellClass =
	"bg-backgroundBlack text-white [&_a]:text-white/90 [&_a:hover]:text-white";

export const devSectionClass =
	"rounded-lg border border-white/15 bg-white/[0.04] p-4 sm:p-5";

export const devMutedClass = "text-white/70";

export const devSubtleClass = "text-white/55";

/** Metric / section cards on the same dark shell as developer metrics (readable gray surface). */
export const dashboardDarkCardClass =
	"rounded-lg border border-white/15 bg-white/[0.04] text-white shadow-none";
