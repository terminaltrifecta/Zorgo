import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const ALGO = "aes-256-gcm";

function key(): Buffer {
	const hex = process.env.INTEGRATION_SECRET_KEY;
	if (!hex || hex.length !== 64) {
		throw new Error("INTEGRATION_SECRET_KEY must be 32 bytes as 64 hex chars");
	}
	return Buffer.from(hex, "hex");
}

// base64 of iv(12) ‖ authTag(16) ‖ ciphertext
export function encryptSecret(plaintext: string): string {
	const iv = randomBytes(12);
	const cipher = createCipheriv(ALGO, key(), iv);
	const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
	return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString("base64");
}

export function decryptSecret(payload: string): string {
	const buf = Buffer.from(payload, "base64");
	const decipher = createDecipheriv(ALGO, key(), buf.subarray(0, 12));
	decipher.setAuthTag(buf.subarray(12, 28));
	return Buffer.concat([decipher.update(buf.subarray(28)), decipher.final()]).toString("utf8");
}
