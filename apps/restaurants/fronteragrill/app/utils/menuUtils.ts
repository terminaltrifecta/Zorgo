import type { Location } from "@zorgo-website-core";
import { formatInTimeZone } from "date-fns-tz";
import { isAfter, isEqual, isBefore } from "date-fns";

export function isClosed(
	time: Date,
	location: Location,
	forceClose: boolean | undefined
): boolean {
	
	if (forceClose) {
		return true;
	}

	const dayOfWeek = time.getDay(); // 0 (Sunday) to 6 (Saturday)
	const days = [
		"sunday",
		"monday",
		"tuesday",
		"wednesday",
		"thursday",
		"friday",
		"saturday",
	];
	const dayName = days[dayOfWeek];

	const openKey = `${dayName}_open` as keyof Location;
	const closeKey = `${dayName}_close` as keyof Location;

	const openTimeStr = location[openKey];
	const closeTimeStr = location[closeKey];

	// If there's no opening or closing time, the location is closed
	if (!openTimeStr || !closeTimeStr) {
		return true;
	}

	const openTime = new Date(
		2025,
		1,
		1,
		parseInt(openTimeStr.toString().split(":")[0] || "0"),
		parseInt(openTimeStr.toString().split(":")[1] || "0"),
		parseInt(openTimeStr.toString().split(":")[2] || "0")
	);
	const closeTime = new Date(
		2025,
		1,
		1,
		parseInt(closeTimeStr.toString().split(":")[0] || "0"),
		parseInt(closeTimeStr.toString().split(":")[1] || "0"),
		parseInt(closeTimeStr.toString().split(":")[2] || "0")
	);

	// Convert the input 'time' (which is in UTC from new Date()) to EST
	const timeInEst = formatInTimeZone(time, "America/New_York", "HH:mm:ss");
	const dateInEst = new Date(
		2025,
		1,
		1,
		parseInt(timeInEst.toString().split(":")[0] || "0"),
		parseInt(timeInEst.toString().split(":")[1] || "0"),
		parseInt(timeInEst.toString().split(":")[2] || "0")
	);

	// Check if the current time (in EST) is within the open interval [openDateEst, closeDateEst)
	const isAfterOpen =
		isAfter(dateInEst, openTime) || isEqual(dateInEst, openTime);
	const isBeforeClose = isBefore(dateInEst, closeTime);

	return !(isAfterOpen && isBeforeClose);
}
