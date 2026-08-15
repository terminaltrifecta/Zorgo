import { OrderItem, portionKey } from "@zorgo/universal";

/**
 * A portion is part of a selection's identity: left-pepperoni and right-pepperoni
 * are two different selections, and dropping the portion here makes an edit
 * between them look like no change at all.
 */
export function selectionIdentity(
	type: string,
	id: number,
	ruleId: number,
	portion?: string | null,
): string {
	return portionKey(`${type}:${ruleId}:${id}`, portion);
}

// Both sides must serialize to the same shape or the comparison is vacuous —
// this used to nest by rule on the incoming side and stay flat on the db side,
// so an item with any selections never compared equal.
function serialize(
	rows: Array<{ key: string; quantity: number; upcharge: number }>,
): string {
	return JSON.stringify(
		rows
			.map((r) => `${r.key}|${r.quantity ?? 1}|${r.upcharge ?? 0}`)
			.sort((a, b) => a.localeCompare(b)),
	);
}

/** Change-detection key for the selections on an incoming order item. */
export function selectionKey(rules: OrderItem["selections"]): string {
	return serialize(
		(rules ?? []).flatMap((r) =>
			(r.selections ?? []).map((s) => ({
				key: selectionIdentity(s.type, s.id, r.rule_id ?? 0, s.portion),
				quantity: s.quantity,
				upcharge: s.upcharge,
			})),
		),
	);
}

/** The same key, built from the junction rows already in the database. */
export function dbSelectionKey(
	selectedItems: any[],
	selectedComponents: any[],
): string {
	return serialize([
		...selectedItems.map((r) => ({
			key: selectionIdentity("item", r.item_id, r.rule_id, r.portion),
			quantity: r.quantity,
			upcharge: r.upcharge_price,
		})),
		...selectedComponents.map((r) => ({
			key: selectionIdentity("component", r.component_id, r.rule_id, r.portion),
			quantity: r.quantity,
			upcharge: r.upcharge_price,
		})),
	]);
}
