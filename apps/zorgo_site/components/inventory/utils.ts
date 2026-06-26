export function formatHours(h: number | null): string {
	if (h === null) return "—";
	if (h === 0) return "Empty";
	if (h < 24) return `${h.toFixed(1)}h`;
	return `${(h / 24).toFixed(1)}d`;
}

/** Runout line for stock cards: "Empty", "4.2h left", or "No usage data yet". */
export function formatRunoutSubtext(hoursUntilEmpty: number | null): string {
	if (hoursUntilEmpty == null) return "No usage data yet";
	if (hoursUntilEmpty === 0) return "Empty";
	return `${formatHours(hoursUntilEmpty)} left`;
}

export function formatQuantity(qty: number, unit: string | null, gramsPerUnit: number | null): string {
	if (gramsPerUnit && gramsPerUnit > 0 && unit && unit !== "g") {
		const val = qty / gramsPerUnit;
		return `${val % 1 === 0 ? val : val.toFixed(1)} ${unit}${val !== 1 ? "s" : ""}`;
	}
	const val = qty % 1 === 0 ? qty.toString() : qty.toFixed(1);
	return unit ? `${val} ${unit}` : `${val}g`;
}
