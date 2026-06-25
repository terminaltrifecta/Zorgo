import type { ForecastItem } from "@zorgo";

export type StockStatus = ForecastItem["status"];

export type StockStatusSection<T> = {
	id: string;
	label: string;
	items: T[];
};

const STATUS_SECTIONS: { id: StockStatus; label: string }[] = [
	{ id: "red", label: "Almost Out" },
	{ id: "yellow", label: "Getting Low" },
	{ id: "green", label: "Good" },
];

export function groupByStockStatus<T>(
	items: T[],
	getForecast: (item: T) => ForecastItem | undefined,
): StockStatusSection<T>[] {
	const buckets: Record<StockStatus, T[]> = {
		red: [],
		yellow: [],
		green: [],
	};
	const unset: T[] = [];

	for (const item of items) {
		const status = getForecast(item)?.status;
		if (status === "red" || status === "yellow" || status === "green") {
			buckets[status].push(item);
		} else {
			unset.push(item);
		}
	}

	const sections: StockStatusSection<T>[] = STATUS_SECTIONS.map(({ id, label }) => ({
		id,
		label,
		items: buckets[id],
	})).filter((section) => section.items.length > 0);

	if (unset.length > 0) {
		sections.push({ id: "unset", label: "Needs setup", items: unset });
	}

	return sections;
}
