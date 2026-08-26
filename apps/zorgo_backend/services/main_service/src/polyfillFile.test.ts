import { describe, expect, it, vi } from "vitest";
import { ensureFileGlobal } from "./polyfillFile";

describe("ensureFileGlobal", () => {
	it("makes multipart form parsing work when the global File class is missing (Node 18 prod runtime)", async () => {
		const body = new FormData();
		body.append("files", new File(["hello"], "resume.pdf", { type: "text/plain" }));
		const req = new Request("http://x/contact/15", { method: "POST", body });

		vi.stubGlobal("File", undefined);
		try {
			await expect(req.clone().formData()).rejects.toThrow();

			ensureFileGlobal();
			const fd = await req.formData();
			const file = fd.get("files") as File;
			expect(file.name).toBe("resume.pdf");
			expect(await file.text()).toBe("hello");
		} finally {
			vi.unstubAllGlobals();
		}
	});

	it("leaves an existing global File class untouched", () => {
		const original = globalThis.File;
		ensureFileGlobal();
		expect(globalThis.File).toBe(original);
	});
});
