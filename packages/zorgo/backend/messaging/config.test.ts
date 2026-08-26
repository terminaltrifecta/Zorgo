import { afterEach, describe, expect, it, vi } from "vitest";

// PGBOSS_SCHEMA is resolved once at import, so each case needs a fresh module.
const load = async (value: string | undefined) => {
	if (value === undefined) delete process.env.PGBOSS_SCHEMA;
	else process.env.PGBOSS_SCHEMA = value;
	vi.resetModules();
	return (await import("./config")).PGBOSS_SCHEMA;
};

afterEach(() => {
	delete process.env.PGBOSS_SCHEMA;
	vi.resetModules();
});

describe("PGBOSS_SCHEMA", () => {
	it("defaults to the shared production schema", async () => {
		await expect(load(undefined)).resolves.toBe("pgboss");
	});

	it("takes an environment override, so a dev box gets its own queue", async () => {
		await expect(load("pgboss_dev")).resolves.toBe("pgboss_dev");
	});

	it("treats a blank override as unset", async () => {
		await expect(load("  ")).resolves.toBe("pgboss");
	});

	// cancelQueuedMessages interpolates this straight into SQL.
	it("rejects anything that is not a plain identifier", async () => {
		await expect(load('pgboss"; drop table job; --')).rejects.toThrow(
			/plain SQL identifier/,
		);
	});
});
