import type { ScaffoldOptions } from "../../types";

export default function generateEnvFile(opts: ScaffoldOptions): string | undefined {
	if (!opts.stripeSecretKey) return undefined;
	return `STRIPE_SECRET_KEY=${opts.stripeSecretKey}\n`;
}
