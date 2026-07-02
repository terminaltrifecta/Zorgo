import { randomBytes, createHash } from "node:crypto";

const secret = randomBytes(32).toString("hex");
const hash = createHash("sha256").update(secret).digest("hex");

console.log(`secret (ZORGO_SITE_SECRET): ${secret}`);
console.log(`hash   (DB secret_hash):    ${hash}`);
