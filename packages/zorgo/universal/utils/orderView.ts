import type { DetailedOrder } from "../interfaces";

/**
 * What an order looks like once it is safe to hand to a browser.
 *
 * A token-gated `/order/[orderId]` page renders a `DetailedOrder` straight from the API
 * response as a client component prop, so whatever survives this function is serialized
 * into the page whether or not it is rendered. Hiding staff attribution in CSS would
 * still ship it.
 *
 * Two things go:
 *
 * 1. **Who acted.** `actorNames` maps a userId to a staff member's name, and an
 * approval event's payload carries that userId, the `deviceId` that acknowledged the
 * ticket, and the `via` path they used. `OrderStatus` renders all three as
 * "Confirmed by Paul K. via an emailed link" — right for a staff dashboard, wrong on a
 * page a customer opens. The date survives, which is the part they asked about.
 *
 * 2. **Kitchen and system events.** The allowlist below is the set of steps a person
 * outside the restaurant can act on. `device.*` is one kitchen tablet talking to
 * another, and `order.confirmation_email_sent` is the email they are reading this
 * link from. An unrecognized event never renders here by default, which is the
 * behavior we want the day someone adds one.
 */
const CUSTOMER_EVENTS = new Set([
	"order.placed",
	"order.requested",
	"order.catering.requested",
	"order.catering.confirmed",
	"order.confirmed",
	"order.paid",
	"order.completed",
	"order.canceled",
	"order.cancelled",
	"order.failed",
	"order.catering.charge_failed",
]);

export function forCustomer(order: DetailedOrder): DetailedOrder {
	const events = order.events
		.filter((event) => CUSTOMER_EVENTS.has(event.event_name))
		// Two rows a catering order writes that say something other than what the reader
		// takes them to mean, both checked against the events table:
		//
		// `order.placed` lands in the same second as `order.catering.requested`, so the
		// timeline opened with two steps that both mean "we have it".
		//
		// `order.completed` fires when the charge settles, *not* when the food is
		// handed over — every confirmed catering order in the DB carries one, timed to
		// the confirm. On an order being delivered next Saturday, a step reading
		// "Completed 9:37 PM" is simply false to the person reading it. The status pill
		// still says Completed when the order actually is, because that comes from
		// `order_status` rather than from here.
		.filter(
			(event) =>
				!(order.is_catering &&
					(event.event_name === "order.placed" || event.event_name === "order.completed")),
		)
		.map((event) => ({ ...event, payload: {} }));

	return { ...order, actorNames: undefined, events };
}
