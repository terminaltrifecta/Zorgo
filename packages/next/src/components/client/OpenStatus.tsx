"use client";

import { useEffect, useState } from "react";
import type { Location } from "@zorgo/universal/interfaces";
import {
	LOCATION_ORDERING_TIMEZONE,
	locationWindowOn,
} from "@zorgo/universal/utils/locationOrderingAvailability";
import { formatInTimeZone } from "date-fns-tz";
import { cn } from "./ItemForm/classes";

/** Per-slot Tailwind classes for the status pill. */
export type OpenStatusItemClasses = Partial<{
	root: string;
	dot: string;
	dotOpen: string;
	dotClosed: string;
	label: string;
}>;

/**
 * Structural / theme defaults. Merged with `itemClasses` via
 * {@link mergeOpenStatusItemClasses}.
 */
export const OPEN_STATUS_DEFAULT_ITEM_CLASSES: Required<OpenStatusItemClasses> = {
	root: "inline-flex items-center gap-2 text-sm",
	dot: "size-2 rounded-full",
	dotOpen: "bg-green-500",
	dotClosed: "bg-foreground/30",
	label: "",
};

export function mergeOpenStatusItemClasses(overrides?: OpenStatusItemClasses) {
	const d = OPEN_STATUS_DEFAULT_ITEM_CLASSES;
	return {
		root: cn(d.root, overrides?.root),
		dot: cn(d.dot, overrides?.dot),
		dotOpen: cn(d.dotOpen, overrides?.dotOpen),
		dotClosed: cn(d.dotClosed, overrides?.dotClosed),
		label: cn(d.label, overrides?.label),
	};
}

/** "11pm", "11:30am" — the on-the-hour case drops its minutes. */
function timeLabel(at: Date): string {
	return formatInTimeZone(at, LOCATION_ORDERING_TIMEZONE, "h:mm a")
		.toLowerCase()
		.replace(":00", "")
		.replace(" ", "");
}

/** How far ahead the next opening is worth naming: today, tomorrow, or a weekday. */
function dayLabel(at: Date, dayOffset: number): string {
	if (dayOffset === 0) return "";
	if (dayOffset === 1) return " tomorrow";
	return ` ${formatInTimeZone(at, LOCATION_ORDERING_TIMEZONE, "EEEE")}`;
}

/**
 * Whether `location` is serving at `now`, and the sentence that says so —
 * "Open until 11pm" / "Closed · opens 11am Tuesday". Pure: every branch is
 * decided by the location's fourteen day-fields and the instant passed in.
 */
export function openStatus(
	location: Location,
	now: Date,
): { open: boolean; label: string } {
	if (location.force_close) return { open: false, label: "Closed" };

	// yesterday's window too, so 1am inside an 11pm–2am night still reads open
	for (const offset of [-1, 0]) {
		const window = locationWindowOn(now, location, offset);
		if (window && now >= window.open && now < window.close) {
			return { open: true, label: `Open until ${timeLabel(window.close)}` };
		}
	}

	for (let offset = 0; offset < 7; offset++) {
		const window = locationWindowOn(now, location, offset);
		if (window && now < window.open) {
			return {
				open: false,
				label: `Closed · opens ${timeLabel(window.open)}${dayLabel(window.open, offset)}`,
			};
		}
	}

	return { open: false, label: "Closed" };
}

export type OpenStatusProps = {
	location: Location | null | undefined;
	/**
	 * Pin the instant to judge against. Left unset the component reads the
	 * visitor's clock after mount and re-checks every minute, so a page built
	 * hours ago never claims to be open once the kitchen has closed.
	 */
	now?: Date;
	itemClasses?: OpenStatusItemClasses;
};

/** How often the live clock re-checks the window. */
const TICK_MS = 60_000;

/**
 * Open/closed pill for one location.
 *
 * Renders nothing until the visitor's clock is known — the server and the first
 * client render must agree, and a statically built page has no instant that is
 * still true when it is served. The hours themselves reach crawlers through the
 * page's JSON-LD, not through this pill.
 */
export function OpenStatus({ location, now, itemClasses }: OpenStatusProps) {
	const [clientNow, setClientNow] = useState<Date>();

	useEffect(() => {
		if (now) return;
		setClientNow(new Date());
		const tick = setInterval(() => setClientNow(new Date()), TICK_MS);
		return () => clearInterval(tick);
	}, [now]);

	// Both sides are absolute instants, so the comparison holds wherever the
	// visitor is; only the labels are rendered in the location's timezone.
	const at = now ?? clientNow;
	if (!location || !at) return null;

	const { open, label } = openStatus(location, at);
	const slots = mergeOpenStatusItemClasses(itemClasses);

	return (
		<span className={slots.root}>
			<span className={cn(slots.dot, open ? slots.dotOpen : slots.dotClosed)} aria-hidden />
			<span className={slots.label}>{label}</span>
		</span>
	);
}
