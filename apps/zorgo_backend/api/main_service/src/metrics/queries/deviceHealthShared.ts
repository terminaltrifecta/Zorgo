import {
	POS_CHECK_CATALOG,
	POS_PERIODIC_CHECK_KEYS,
	POS_SYNC_CHECK_KEYS,
	PERIODIC_CHECK_KEYS_BY_DEVICE_TYPE,
	type PosCheckKey,
} from "@zorgo/universal/posHealthChecks";
import type { InteractionsMetricRequest } from "@zorgo/universal/schemas";

type KnownDeviceType = keyof typeof PERIODIC_CHECK_KEYS_BY_DEVICE_TYPE;

export type SyncVisualState =
	| "neutral"
	| "started"
	| "success"
	| "recovered"
	| "failure"
	| "timeout"
	| "disconnected";

export function toBucketKey(bucket: Date | string): string {
	return typeof bucket === "string" ? bucket : bucket.toISOString();
}

export function startOfBucketUTC(
	date: Date,
	groupSize: InteractionsMetricRequest["groupSize"],
): Date {
	const bucket = new Date(date);
	if (groupSize === "month") {
		return new Date(Date.UTC(bucket.getUTCFullYear(), bucket.getUTCMonth(), 1));
	}
	if (groupSize === "week") {
		const start = new Date(
			Date.UTC(bucket.getUTCFullYear(), bucket.getUTCMonth(), bucket.getUTCDate()),
		);
		const day = start.getUTCDay();
		const diffToMonday = (day + 6) % 7;
		start.setUTCDate(start.getUTCDate() - diffToMonday);
		return start;
	}
	if (groupSize === "day") {
		return new Date(
			Date.UTC(bucket.getUTCFullYear(), bucket.getUTCMonth(), bucket.getUTCDate()),
		);
	}
	if (groupSize === "four_hour") {
		const hour = bucket.getUTCHours();
		const alignedHour = hour - (hour % 4);
		return new Date(
			Date.UTC(
				bucket.getUTCFullYear(),
				bucket.getUTCMonth(),
				bucket.getUTCDate(),
				alignedHour,
			),
		);
	}
	return new Date(
		Date.UTC(
			bucket.getUTCFullYear(),
			bucket.getUTCMonth(),
			bucket.getUTCDate(),
			bucket.getUTCHours(),
		),
	);
}

export function addBucketUTC(
	date: Date,
	groupSize: InteractionsMetricRequest["groupSize"],
): Date {
	const next = new Date(date);
	if (groupSize === "month") {
		next.setUTCMonth(next.getUTCMonth() + 1);
		return next;
	}
	if (groupSize === "week") {
		next.setUTCDate(next.getUTCDate() + 7);
		return next;
	}
	if (groupSize === "day") {
		next.setUTCDate(next.getUTCDate() + 1);
		return next;
	}
	if (groupSize === "four_hour") {
		next.setUTCHours(next.getUTCHours() + 4);
		return next;
	}
	next.setUTCHours(next.getUTCHours() + 1);
	return next;
}

export function buildBucketKeys(
	startDate: string,
	endDate: string,
	groupSize: InteractionsMetricRequest["groupSize"],
): string[] {
	const start = new Date(startDate);
	const end = new Date(endDate);
	if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) {
		return [];
	}

	const keys: string[] = [];
	let cursor = startOfBucketUTC(start, groupSize);
	while (cursor <= end) {
		keys.push(cursor.toISOString());
		cursor = addBucketUTC(cursor, groupSize);
	}
	return keys;
}

export function normalizeDeviceType(deviceType: string): KnownDeviceType {
	const normalized = deviceType.trim().toLowerCase() as KnownDeviceType;
	return normalized in PERIODIC_CHECK_KEYS_BY_DEVICE_TYPE ? normalized : "pos";
}

export function getPeriodicCheckKeysForDeviceType(deviceType: string): readonly PosCheckKey[] {
	return PERIODIC_CHECK_KEYS_BY_DEVICE_TYPE[
		normalizeDeviceType(deviceType)
	] as readonly PosCheckKey[];
}

export function getSyncCheckKeys(): readonly PosCheckKey[] {
	return POS_SYNC_CHECK_KEYS as readonly PosCheckKey[];
}

export function getCheckLabel(checkKey: string): string {
	return POS_CHECK_CATALOG[checkKey as PosCheckKey]?.label ?? checkKey;
}

export function getSyncIdleBehavior(checkKey: string): string {
	const def = POS_CHECK_CATALOG[checkKey as PosCheckKey];
	if (!def || !("bucketIdleBehavior" in def)) return "none";
	return def.bucketIdleBehavior ?? "none";
}

export function getSyncPointValue(state: SyncVisualState): number {
	switch (state) {
		case "success":
		case "recovered":
			return 1;
		case "started":
			return 0.55;
		case "failure":
		case "timeout":
		case "disconnected":
			return 0.26;
		case "neutral":
		default:
			return 0.12;
	}
}

export function deriveSyncVisualState(results: string[]): SyncVisualState {
	if (results.some((result) => result === "timeout")) return "timeout";
	if (results.some((result) => result === "failure")) return "failure";
	if (results.some((result) => result === "disconnected")) return "disconnected";
	if (results.some((result) => result === "recovered")) return "recovered";
	if (results.some((result) => result === "success")) return "success";
	if (results.some((result) => result === "started")) return "started";
	return "neutral";
}

export const ALL_POS_CHECK_KEYS = [
	...POS_PERIODIC_CHECK_KEYS,
	...POS_SYNC_CHECK_KEYS,
] as const satisfies readonly PosCheckKey[];
