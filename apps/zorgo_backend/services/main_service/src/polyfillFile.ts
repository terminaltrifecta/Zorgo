import { File as NodeFile } from "node:buffer";

/** `File` only became a global in Node 20 — undici's multipart parser (used by Hono's
 * parseBody and Request#formData) references the global unconditionally, so any file
 * upload throws "ReferenceError: File is not defined" on Node 18. */
export function ensureFileGlobal(): void {
	if (typeof globalThis.File === "undefined") {
		globalThis.File = NodeFile as unknown as typeof globalThis.File;
	}
}
