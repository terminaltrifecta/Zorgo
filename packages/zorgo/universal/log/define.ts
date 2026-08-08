import { z, type ZodType } from "zod";

export type Descriptor<S extends ZodType = ZodType> = {
	name: string;
	schema: S;
	/**
	 * agent_service acts on this event, so the backend logger enqueues an AGENT_EVENTS
	 * job for it as well as writing the row. Lives on the descriptor rather than in a
	 * separate allowlist so the schema and the consequence cannot drift apart.
	 */
	actionable: boolean;
};

type Marked<S extends ZodType = ZodType> = { schema: S; actionable: true };
type Tree = { [k: string]: ZodType | Marked | Tree };

/** Wrap a schema at its declaration site to make the built descriptor actionable. */
export const actionable = <S extends ZodType>(schema: S): Marked<S> => ({
	schema,
	actionable: true,
});

const isMarked = (value: unknown): value is Marked =>
	typeof value === "object" && value !== null && (value as Marked).actionable === true;

type Built<T extends Tree> = {
	[K in keyof T]: T[K] extends ZodType
		? Descriptor<T[K]>
		: T[K] extends { schema: infer S extends ZodType; actionable: true }
			? Descriptor<S>
			: T[K] extends Tree
				? Built<T[K]>
				: never;
};

export function build<T extends Tree>(prefix: string, tree: T): Built<T> {
	const out: Record<string, unknown> = {};
	for (const [key, value] of Object.entries(tree)) {
		const name = `${prefix}.${key}`;
		out[key] =
			value instanceof z.ZodType
				? ({ name, schema: value, actionable: false } satisfies Descriptor)
				: isMarked(value)
					? ({ name, schema: value.schema, actionable: true } satisfies Descriptor)
					: build(name, value as Tree);
	}
	return out as Built<T>;
}

export const isDescriptor = (value: unknown): value is Descriptor =>
	typeof value === "object" &&
	value !== null &&
	"name" in value &&
	(value as Descriptor).schema instanceof z.ZodType;

/** Every descriptor in a tree, depth-first. The input to any derived allowlist. */
export function descriptorsIn(node: unknown, into: Descriptor[] = []): Descriptor[] {
	if (isDescriptor(node)) {
		into.push(node);
		return into;
	}
	if (node && typeof node === "object")
		for (const child of Object.values(node)) descriptorsIn(child, into);
	return into;
}

// self-check
if (process.env.NODE_ENV !== "production") {
	const sample = build("order", {
		placed: z.object({ orderId: z.number() }),
		catering: {
			placed: actionable(z.object({ orderId: z.number(), headcount: z.number() })),
		},
	});
	const assert = (cond: unknown, msg: string) => {
		if (!cond) throw new Error(`define.ts assert: ${msg}`);
	};
	assert(sample.placed.name === "order.placed", "leaf name");
	assert(sample.catering.placed.name === "order.catering.placed", "nested name");
	assert(sample.placed.schema.safeParse({ orderId: 1 }).success, "leaf schema parses");
	assert(sample.catering.placed.schema.safeParse({ orderId: 1, headcount: 2 }).success, "marked schema parses");
	assert(sample.placed.actionable === false, "bare leaf is not actionable");
	assert(sample.catering.placed.actionable === true, "marked leaf is actionable");
	assert(descriptorsIn(sample).length === 2, "descriptorsIn walks nested");
	console.log("define.ts ok");
}
