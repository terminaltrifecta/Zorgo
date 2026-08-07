/**
 * Live check for notification fan-out: who `subscribersForLocation` picks, against the
 * seeded fixture on the branch project (franchise 9001, locations 9101/9102).
 *
 * Not a vitest — it deliberately hits the real database, which the unit suite may not.
 * Run: pnpm fanout:check
 */
import assert from "node:assert/strict";
import { createBackendSupabase } from "@zorgo/backend";
import { subscribersForLocation } from "@zorgo/backend/notifications/recipients";

const supabase = createBackendSupabase("fanout-check");

const show = (rs: Awaited<ReturnType<typeof subscribersForLocation>>) =>
	rs.map((r) => `${r.email ?? r.phone}[${r.channels.join(",")}]`).sort();

const at9101 = await subscribersForLocation(9101, 9001, supabase);
const at9102 = await subscribersForLocation(9102, 9001, supabase);
console.log("9101:", show(at9101));
console.log("9102:", show(at9102));

// kcjayd opted into both; mixed@ into 9102 only; the legacy 9102-scoped address must not
// reach 9101, while the franchise-wide legacy address reaches both.
assert.deepEqual(show(at9101), [
	"kcjayd+franchise@gmail.com[email]",
	"kcjayd@gmail.com[email]",
]);
assert.deepEqual(show(at9102), [
	"kcjayd+franchise@gmail.com[email]",
	"kcjayd+secondav@gmail.com[email]",
	"kcjayd@gmail.com[email]",
	"mixed@zorgo.test[email]",
]);

// An sms pref is a wish: no consent row and no confirmed phone means no sms channel.
assert.equal(
	at9101.some((r) => r.channels.includes("sms")),
	false,
);

console.log("OK");
