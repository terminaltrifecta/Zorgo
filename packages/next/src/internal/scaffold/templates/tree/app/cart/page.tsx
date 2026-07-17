"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
    useCart,
    useItemCustomization,
    usePromotions,
    type OrderItem,
} from "@zorgo/next";

function money(cents: number) {
    return `$${(cents / 100).toFixed(2)}`;
}

export default function CartPage() {
    const {
        items,
        isEmpty,
        subtotal,
        discount,
        tax,
        serviceFee,
        total,
        removeItem,
        resetCart,
    } = useCart();

    if (isEmpty) {
        return (
            <div className="flex flex-col content-center justify-center items-center gap-4 p-4">
                <h1 className="text-2xl font-bold">Cart</h1>
                <p>Your cart is empty.</p>
                <Link href="/menu" className="bg-blue-500 text-white p-2 rounded-md">
                    Browse the menu
                </Link>
            </div>
        );
    }

    return (
        <div className="flex flex-col content-center justify-center items-center gap-4 p-4">
            <h1 className="text-2xl font-bold">Cart</h1>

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

            <div className="flex flex-row gap-2">
                <button onClick={resetCart} className="p-2 rounded-md border">
                    Clear cart
                </button>
                <Link href="/payment" className="bg-blue-500 text-white p-2 rounded-md">
                    Checkout
                </Link>
            </div>
        </div>
    );
}

/**
 * One editable cart row. Drives its own `useItemCustomization` seeded from
 * the cart item so the +/- quantity control writes back through the same
 * validation/pricing path as the /menu/[id] customization flow, instead of
 * poking the cart directly.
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
                onClick={() =>
                    quantity > 1 ? setQuantity((q) => q - 1) : onRemove()
                }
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
