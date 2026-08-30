import { describe, expect, it } from "vitest";
import { CHECKOUT_HOLD_COPY } from "./classes";
import { buildReturnUrl } from "./PaymentStep";
import { PaymentStore } from "@zorgo/universal/store";

// PaymentStep and CheckoutForm both pick their copy with the same two-line rule.
// Testing the rule beats mounting Stripe's <Elements> to read a button label.
const label = (intentType: string | null, total: number, hold = CHECKOUT_HOLD_COPY) =>
    intentType === "setup_intent" ? hold.submitLabel : `Pay $${(total / 100).toFixed(2)}`;

describe("checkout hold copy", () => {
    it("asks to save the card for a setup_intent", () => {
        expect(label("setup_intent", 240000)).toBe("Save card & send request");
    });

    it("still says Pay for a payment_intent", () => {
        expect(label("payment_intent", 1250)).toBe("Pay $12.50");
        expect(label(null, 1250)).toBe("Pay $12.50");
    });

    // The whole point: a catering customer must not be told money moved.
    it("never claims payment succeeded in the hold success message", () => {
        const msg = CHECKOUT_HOLD_COPY.successMessage("$2,400.00");
        expect(CHECKOUT_HOLD_COPY.successTitle).not.toMatch(/paid|payment successful/i);
        expect(msg).toMatch(/nothing has been charged/i);
        // and it names the amount rather than hiding it
        expect(msg).toContain("$2,400.00");
    });

    // The return URL only carries an amount because PaymentStep appends one.
    // If that ever stops, the panel must go quiet, not promise "$0.00".
    it("names no figure when the amount is unknown", () => {
        const msg = CHECKOUT_HOLD_COPY.successMessage(null);
        expect(msg).toMatch(/nothing has been charged/i);
        expect(msg).not.toMatch(/\$/);
    });

    it("lets a site override the copy without losing the rest", () => {
        const hold = { ...CHECKOUT_HOLD_COPY, submitLabel: "Reserve the truck" };
        expect(label("setup_intent", 0, hold)).toBe("Reserve the truck");
        expect(hold.successTitle).toBe(CHECKOUT_HOLD_COPY.successTitle);
    });
});

// The Stripe redirect is a full page load: every store is empty on the way back,
// so whatever the success panel needs must survive in this URL and nowhere else.
// These two functions are the write and read halves of that, and they are in
// different packages — the round trip is the only thing that proves they agree.
describe("checkout return URL", () => {
    const { getReturnStatus } = PaymentStore.getState();
    const read = (url: string) =>
        getReturnStatus(`${url}&setup_intent=seti_123&redirect_status=succeeded`);

    it("carries the order back so the panel can link to it", () => {
        const status = read(
            buildReturnUrl({
                siteUrl: "https://gozestia.com",
                checkoutHref: "/checkout",
                amountCents: 240000,
                orderId: 4417,
                orderToken: "tok abc/=",
            }),
        );
        expect(status.succeeded).toBe(true);
        expect(status.orderId).toBe(4417);
        // Encoded on the way out, decoded on the way in — a raw token would break
        // the query string on the first slash or space.
        expect(status.orderToken).toBe("tok abc/=");
        expect(status.amount).toBe(240000);
    });

    // A link with an id but no token lands on "this link is incomplete", which is
    // worse than the plain "Back home" the panel falls back to.
    it("omits the order entirely when the token could not be minted", () => {
        const url = buildReturnUrl({
            siteUrl: "https://gozestia.com",
            checkoutHref: "/checkout",
            amountCents: 240000,
            orderId: 4417,
            orderToken: null,
        });
        expect(url).not.toContain("order");
        expect(read(url).orderId).toBeUndefined();
    });

    it("ignores a junk order id rather than linking to /order/NaN", () => {
        const status = read("https://gozestia.com/checkout?amount=0&order=abc&order_token=t");
        expect(status.orderId).toBeUndefined();
        expect(status.orderToken).toBeUndefined();
    });
});
