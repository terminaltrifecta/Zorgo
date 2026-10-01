import { describe, expect, it } from "vitest";
import { canShiftBy, formatShift, rescheduleStartTime } from "./rescheduleTime";

const at = (h: number, m: number) => new Date(2026, 9, 1, h, m);

describe("rescheduleStartTime", () => {
	it("starts from the current due time when it's still ahead", () => {
		expect(rescheduleStartTime(at(12, 30), at(12, 10))).toEqual(at(12, 30));
	});

	it("starts an overdue order from the next 5-minute mark after now", () => {
		expect(rescheduleStartTime(at(11, 0), at(11, 32))).toEqual(at(11, 35));
	});

	it("keeps now when now already sits on a 5-minute mark", () => {
		expect(rescheduleStartTime(at(11, 0), at(11, 30))).toEqual(at(11, 30));
	});

	it("does not treat a due time of exactly now as overdue", () => {
		expect(rescheduleStartTime(at(11, 32), at(11, 32))).toEqual(at(11, 32));
	});
});

describe("canShiftBy", () => {
	const now = at(12, 0);

	it("always allows pushing later, even from a time in the past", () => {
		expect(canShiftBy(at(11, 0), 5, now)).toBe(true);
	});

	it("allows pulling earlier down to exactly now, not past it", () => {
		expect(canShiftBy(at(12, 15), -15, now)).toBe(true);
		expect(canShiftBy(at(12, 10), -15, now)).toBe(false);
	});
});

describe("formatShift", () => {
	it("signs the change against the current due time", () => {
		expect(formatShift(0)).toBe("No change");
		expect(formatShift(20)).toBe("+20 min");
		expect(formatShift(-10)).toBe("−10 min");
	});
});
