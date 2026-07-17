"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
    Elements,
    PaymentElement,
    useElements,
    useStripe,
} from "@stripe/react-stripe-js";
import {
    useCart,
    useCustomer,
    useItemCustomization,
    useLocation,
    usePayment,
    usePromotions,
    DynamicFormShell,
    NameFields,
    PhoneField,
    EmailField,
    SubmitButton,
    type OrderItem,
} from "@zorgo/next";
import type { Customer } from "@zorgo/universal/interfaces";

function money(cents: number) {
    return `$${(cents / 100).toFixed(2)}`;
}

/**
 * Single checkout route: cart + customer details, then the Stripe form.
 * The order + payment intent are created on the details submit (not on mount),
 * so the collected customer and any applied promo are baked into the charge.
 */
export default function CheckoutPage() {
    const {
        clientSecret,
        stripe,
        elementOptions,
        isReady,
        isLoading,
        error,
        getReturnStatus,
    } = usePayment();
    const { isEmpty, resetCart } = useCart();
    const { currentLocation, availableLocations, setLocation, needsLocationSelection } =
        useLocation({ promptLocationSelection: true });

    // stripe redirects back here with ?redirect_status=... after confirmation
    const [returnStatus, setReturnStatus] = useState<ReturnType<
        typeof getReturnStatus
    > | null>(null);
    useEffect(() => {
        if (window.location.search.includes("redirect_status")) {
            const status = getReturnStatus(window.location.href);
            setReturnStatus(status);
            if (status.succeeded) resetCart();
        }
    }, []);

    if (returnStatus) {
        return (
            <Shell>
                {returnStatus.succeeded ? (
                    <>
                        <p>Payment successful. Thank you!</p>
                        <Link href="/" className="bg-blue-500 text-white p-2 rounded-md">
                            Back home
                        </Link>
                    </>
                ) : (
                    <>
                        <p className="text-red-500">{returnStatus.error}</p>
                        <Link href="/checkout" className="bg-blue-500 text-white p-2 rounded-md">
                            Try again
                        </Link>
                    </>
                )}
            </Shell>
        );
    }

    if (isEmpty && !isLoading && !clientSecret) {
        return (
            <Shell>
                <p>Your cart is empty.</p>
                <Link href="/menu" className="bg-blue-500 text-white p-2 rounded-md">
                    Browse the menu
                </Link>
            </Shell>
        );
    }

    if (error) {
        return (
            <Shell>
                <p className="text-red-500">{error}</p>
                <Link href="/menu" className="bg-blue-500 text-white p-2 rounded-md">
                    Back to menu
                </Link>
            </Shell>
        );
    }

    // payment can't start without a location, and none is auto-selected. force a
    // choice here rather than stalling forever.
    if (needsLocationSelection) {
        return (
            <Shell>
                <p>Please choose a location to continue.</p>
                <select
                    className="border p-2 rounded-md"
                    value=""
                    onChange={(e) => {
                        const next = availableLocations.find(
                            (l) => l.location_id === parseInt(e.target.value),
                        );
                        if (next) setLocation(next);
                    }}
                >
                    <option value="" disabled>
                        Select a location
                    </option>
                    {availableLocations.map((location) => (
                        <option
                            key={location.location_id}
                            value={location.location_id.toString()}
                        >
                            {location.name}
                        </option>
                    ))}
                </select>
            </Shell>
        );
    }

    // once the intent exists, the card form takes over. before that, collect the
    // cart + customer details that feed the order.
    if (isReady && elementOptions) {
        return (
            <Shell>
                <Elements
                    key={currentLocation?.stripe_account_id}
                    stripe={stripe!}
                    options={elementOptions}
                >
                    <PaymentStep />
                </Elements>
            </Shell>
        );
    }

    return (
        <Shell>
            <DetailsStep />
        </Shell>
    );
}

/** Cart + name/phone/email + promo. Submit sets the customer, then starts checkout. */
function DetailsStep() {
    const {
        items,
        subtotal,
        discount,
        tax,
        serviceFee,
        total,
        removeItem,
        resetCart,
    } = useCart();
    const { customer, setCustomer } = useCustomer();
    const { startCheckout } = usePayment();
    const [submitError, setSubmitError] = useState<string | undefined>();

    const handleSubmit = async (values: Record<string, unknown>) => {
        // write identity into workingOrder.customer BEFORE the order is created —
        // createOrder spreads the working order, so this is what reaches the DB.
        const filledCustomer: Customer = {
            first_name: values.firstName as string,
            last_name: values.lastName as string,
            phone: values.phone as string,
            email: values.email as string,
        };
        setCustomer(filledCustomer);

        try {
            // creates the order (with customer + promo) and the payment intent;
            // success flips this route to the payment step on re-render
            await startCheckout();
        } catch (err) {
            setSubmitError(
                err instanceof Error ? err.message : "Could not start payment.",
            );
        }
    };

    return (
        <>
            <Steps current={1} />

            <div>
                {items.map((item, index) => (
                    <CartLine
                        key={`${item.item_id}-${index}`}
                        item={item}
                        index={index}
                        striped={index % 2 === 0}
                        onRemove={() => removeItem(index)}
                    />
                ))}
            </div>

            <PromoCode />

            <div className="flex flex-col w-120 gap-1">
                <Line label="Subtotal" value={subtotal} />
                {discount > 0 && <Line label="Discount" value={-discount} />}
                <Line label="Tax" value={tax} />
                {serviceFee > 0 && <Line label="Service fee" value={serviceFee} />}
                <div className="flex flex-row justify-between font-bold">
                    <span>Total</span>
                    <span>{money(total)}</span>
                </div>
            </div>

            <DynamicFormShell onSubmit={handleSubmit} className="flex flex-col gap-4 w-120">
                <NameFields
                    firstNameInitialValue={customer.first_name ?? ""}
                    lastNameInitialValue={customer.last_name ?? ""}
                />
                <PhoneField initialValue={customer.phone ?? ""} />
                <EmailField initialValue={customer.email ?? ""} />

                {submitError && <p className="text-red-500 text-sm">{submitError}</p>}

                <div className="flex flex-row gap-2">
                    <button
                        type="button"
                        onClick={resetCart}
                        className="p-2 rounded-md border"
                    >
                        Clear cart
                    </button>
                    <SubmitButton
                        label="Continue to payment"
                        loadingLabel="Setting up..."
                        className="flex-1 bg-blue-500 text-white p-2 rounded-md disabled:opacity-50"
                    />
                </div>
            </DynamicFormShell>
        </>
    );
}

/** The Stripe card form. Customer was already stored in DetailsStep. */
function PaymentStep() {
    const stripe = useStripe();
    const elements = useElements();
    const {
        total,
        clientSecret,
        submitPayment,
        paymentElementOptions,
        getReturnUrl,
        resetCheckout,
    } = usePayment();
    const { customer } = useCustomer();
    const [submitError, setSubmitError] = useState<string | undefined>();

    const handleSubmit = async () => {
        if (!stripe || !elements || !clientSecret) return;

        const { error } = await elements.submit();
        if (error) {
            setSubmitError(error.message ?? "Please check your card details.");
            // throwing sets the shell status to error so the button re-enables
            throw error;
        }

        // on success stripe redirects to the return url with ?redirect_status=succeeded
        const returnUrl = `${getReturnUrl()}/checkout`;
        const result = await submitPayment(
            stripe,
            elements,
            clientSecret,
            returnUrl,
            customer,
        );
        if (!result.success) setSubmitError(result.error);
    };

    return (
        <>
            <Steps current={2} />

            <DynamicFormShell onSubmit={handleSubmit} className="flex flex-col gap-4 w-120">
                <PaymentElement options={paymentElementOptions} />

                {submitError && <p className="text-red-500 text-sm">{submitError}</p>}

                <div className="flex flex-row gap-2">
                    {/* clears the intent so DetailsStep takes over again */}
                    <button
                        type="button"
                        onClick={resetCheckout}
                        className="p-2 rounded-md border"
                    >
                        Back to order
                    </button>
                    <SubmitButton
                        label={`Pay ${money(total ?? 0)}`}
                        loadingLabel="Processing..."
                        className="flex-1 bg-blue-500 text-white p-2 rounded-md disabled:opacity-50"
                    />
                </div>
            </DynamicFormShell>
        </>
    );
}

/** Two-step progress indicator: details → payment. */
function Steps({ current }: { current: 1 | 2 }) {
    const labels = ["Your details", "Payment"];
    return (
        <div className="flex flex-row items-center gap-2 w-120">
            {labels.map((label, i) => {
                const n = i + 1;
                const active = n <= current;
                return (
                    <div key={label} className="flex flex-1 items-center gap-2">
                        <div
                            className={`w-6 h-6 rounded-full flex items-center justify-center text-sm ${active ? "bg-blue-500 text-white" : "bg-gray-300"}`}
                        >
                            {n}
                        </div>
                        <span className={`text-sm ${active ? "font-medium" : "opacity-60"}`}>
                            {label}
                        </span>
                        {i < labels.length - 1 && (
                            <div
                                className={`flex-1 h-0.5 ${current > n ? "bg-blue-500" : "bg-gray-300"}`}
                            />
                        )}
                    </div>
                );
            })}
        </div>
    );
}

/**
 * One editable cart row. Drives its own `useItemCustomization` seeded from
 * the cart item so the +/- quantity control writes back through the same
 * validation/pricing path as the /menu/[id] customization flow.
 */
function CartLine({
    item,
    index,
    striped,
    onRemove,
}: {
    item: OrderItem;
    index: number;
    striped: boolean;
    onRemove: () => void;
}) {
    const { quantity, setQuantity, submit, canSubmit, price } =
        useItemCustomization(item.base_item_id, item, index);

    // skip the mount render — quantity already matches the cart's copy then
    const mounted = useRef(false);
    useEffect(() => {
        if (!mounted.current) {
            mounted.current = true;
            return;
        }
        if (canSubmit) submit();
    }, [quantity]);

    return (
        <div
            className={`flex flex-row items-center gap-2 w-120 p-2 ${striped ? "bg-gray-300" : "bg-white"}`}
        >
            <div className="flex-1">
                <h2>{item.name}</h2>
                {/* selections made in /menu/[id] */}
                {item.selections?.map((rs) => (
                    <p key={rs.rule_id} className="text-sm opacity-70">
                        {rs.selections.map((s) => s.name).join(", ")}
                    </p>
                ))}
                <p>{money(price)}</p>
            </div>

            <button
                className="bg-gray-400 w-8 h-8 rounded-md"
                onClick={() => (quantity > 1 ? setQuantity((q) => q - 1) : onRemove())}
            >
                -
            </button>
            <span className="w-8 text-center">{quantity}</span>
            <button
                className="bg-gray-400 w-8 h-8 rounded-md"
                onClick={() => setQuantity((q) => q + 1)}
            >
                +
            </button>

            <button onClick={onRemove}>Remove</button>
        </div>
    );
}

function Line({ label, value }: { label: string; value: number }) {
    return (
        <div className="flex flex-row justify-between">
            <span>{label}</span>
            <span>{money(value)}</span>
        </div>
    );
}

function PromoCode() {
    // appliedPromo covers both code-gated and automatic item promos
    const { promoCode, appliedPromo, applyPromo, removePromo, error, loading } =
        usePromotions();
    const [draft, setDraft] = useState("");

    if (appliedPromo) {
        return (
            <div className="flex flex-row items-center gap-2 w-120">
                <span className="flex-1">{appliedPromo.name} applied</span>
                {/* only code-gated promos are the customer's to remove */}
                {promoCode && <button onClick={removePromo}>Remove</button>}
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-1 w-120">
            <div className="flex flex-row gap-2">
                <input
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="Promo code"
                    className="flex-1 border rounded-md p-2"
                />
                <button
                    disabled={loading || !draft.trim()}
                    onClick={() => applyPromo(draft)}
                    className="bg-blue-500 text-white p-2 rounded-md disabled:opacity-50"
                >
                    {loading ? "Applying…" : "Apply"}
                </button>
            </div>
            {error && <p className="text-red-500 text-sm">{error}</p>}
        </div>
    );
}

function Shell({ children }: { children: React.ReactNode }) {
    return (
        <div className="flex flex-col content-center justify-center items-center gap-4 p-4">
            <h1 className="text-2xl font-bold">Checkout</h1>
            {children}
        </div>
    );
}
