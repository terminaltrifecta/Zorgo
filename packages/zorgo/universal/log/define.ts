import { z, type ZodType } from "zod";

export type Descriptor<S extends ZodType = ZodType> = {
	name: string;
	schema: S;
};

type Tree = { [k: string]: ZodType | Tree };

type Built<T extends Tree> = {
	[K in keyof T]: T[K] extends ZodType
		? Descriptor<T[K]>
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
				? ({ name, schema: value } satisfies Descriptor)
				: build(name, value as Tree);
	}
	return out as Built<T>;
}

// self-check
if (process.env.NODE_ENV !== "production" && require.main === module) {
	const sample = build("order", {
		placed: z.object({ orderId: z.number() }),
		catering: { placed: z.object({ orderId: z.number(), headcount: z.number() }) },
	});
	const assert = (cond: unknown, msg: string) => {
		if (!cond) throw new Error(`define.ts assert: ${msg}`);
	};
	assert(sample.placed.name === "order.placed", "leaf name");
	assert(sample.catering.placed.name === "order.catering.placed", "nested name");
	assert(sample.placed.schema.safeParse({ orderId: 1 }).success, "leaf schema parses");
	console.log("define.ts ok");
}
