import Link from "next/link";
import type { Capability } from "@zorgo/universal/capabilities";
import type { DetailedOrder } from "@zorgo/universal/interfaces";
import { forCustomer } from "@zorgo/universal/utils/orderView";
import { Section } from "../client/Section";
import { OrderPanel } from "../client/OrderPanel";

/**
 * The whole `/order/[orderId]` body, owned by the package so a package bump updates
 * every scaffolded site — the emailed order link: `/order/1234?token=…`.
 *
 * The token is the whole authorization story and it is enforced at the API, not here.
 * `GET /catering/order/:orderId` refuses a missing, wrong or expired token, refuses a
 * token minted for a *different* order, and resolves the holder's capabilities live —
 * a customer's token comes back with `capabilities: []`, so the same page renders
 * read-only for them and actionable for staff. There is deliberately no middleware in
 * front of this route: a second check on the site could only ever be a weaker copy of
 * that one, and nothing sensitive is rendered before the fetch answers.
 *
 * Fetched here rather than in the browser so the order body never reaches client JS
 * unless it is rendered, and so a link with no token costs no round trip.
 */
export async function CustomerOrderPage({
	params,
	searchParams,
}: {
	params: Promise<{ orderId: string }>;
	searchParams: Promise<{ token?: string }>;
}) {
	const { orderId } = await params;
	const { token } = await searchParams;

	if (!token) {
		return (
			<Problem
				title="This link is incomplete."
				body="Order links arrive by email and carry a code that identifies the order. Open the link from your email again, or give us a call and we'll look it up for you."
			/>
		);
	}

	const res = await fetch(
		`${process.env.NEXT_PUBLIC_API_BASE_URL}/catering/order/${encodeURIComponent(orderId)}?token=${encodeURIComponent(token)}`,
		{ cache: "no-store" },
	).catch(() => null);

	const data = (await res?.json().catch(() => null)) as
		| { order?: DetailedOrder; capabilities?: Capability[]; error?: string }
		| null;

	if (!res?.ok || !data?.order) {
		return (
			<Problem
				title="We couldn't open this order."
				body={
					res?.status === 401
						? "This link has expired or has already been replaced by a newer one. Order links are good for 30 days. Call the restaurant and we'll send a fresh one."
						: (data?.error ?? "Something went wrong on our side. Try the link again in a moment.")
				}
			/>
		);
	}

	return (
		<OrderPanel
			// Staff attribution and kitchen events are dropped here, on the server —
			// OrderPanel is a client component, so anything left on the order is shipped
			// to the browser whether it renders or not.
			order={forCustomer(data.order)}
			capabilities={data.capabilities ?? []}
			token={token}
			reference={data.order.order_code ?? `#${orderId}`}
		/>
	);
}

function Problem({ title, body }: { title: string; body: string }) {
	return (
		<Section eyebrow="Order status">
			<div className="flex flex-col gap-6">
				<h1 className="max-w-prose">{title}</h1>
				<p className="max-w-prose text-foreground/80">{body}</p>
				<Link href="/locations" className="font-bold text-primary underline underline-offset-4">
					Find your restaurant
				</Link>
			</div>
		</Section>
	);
}
