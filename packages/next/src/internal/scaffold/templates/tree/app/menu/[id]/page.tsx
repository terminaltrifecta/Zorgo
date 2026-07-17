"use client";
import { useParams, useRouter } from "next/navigation";
import { useItemCustomization } from "@zorgo/next";

function money(cents: number) {
    return `$${(cents / 100).toFixed(2)}`;
}

export default function ItemPage() {
    const { id } = useParams<{ id: string }>();
    const router = useRouter();

    const {
        item,
        variant,
        variants,
        setVariant,
        ruleGroups,
        unmetRule,
        canSubmit,
        submit,
        quantity,
        setQuantity,
        comments,
        setComments,
        setComponentServings,
        price,
        salePrice,
        isEditMode,
        draft,
    } = useItemCustomization(Number(id));

    if (!item) {
        return <div>Item not found.</div>;
    }

    return (
        <div className="flex flex-col gap-4 p-4 max-w-2xl mx-auto">
            <h1 className="text-2xl font-bold">{item.name}</h1>
            {item.description && <p className="opacity-70">{item.description}</p>}

            {variants.length > 1 && (
                <div className="flex flex-col gap-2">
                    <h2 className="font-bold">Size</h2>
                    <div className="flex flex-row flex-wrap gap-2">
                        {variants.map((v) => (
                            <button
                                key={v.item_id}
                                onClick={() => setVariant(v)}
                                className={`p-2 rounded-md border ${v.item_id === variant.item_id ? "bg-blue-500 text-white" : "bg-white"}`}
                            >
                                {v.name} — {money(v.price)}
                            </button>
                        ))}
                    </div>
                </div>
            )}

            {(variant.components?.length ?? 0) > 0 && (
                <div className="flex flex-col gap-2">
                    <h2 className="font-bold">Servings</h2>
                    {variant.components!.map((component) => {
                        const servings =
                            draft?.components?.find((c) => c.id === component.id)
                                ?.quantity_servings ??
                            component.servings_per_item ??
                            1;
                        return (
                            <div
                                key={component.id}
                                className="flex flex-row items-center justify-between gap-2"
                            >
                                <span>{component.name}</span>
                                <div className="flex flex-row items-center gap-2">
                                    <button
                                        className="bg-gray-300 w-8 h-8 rounded-md"
                                        onClick={() =>
                                            setComponentServings(component.id, servings - 1)
                                        }
                                    >
                                        -
                                    </button>
                                    <span className="w-8 text-center">{servings}</span>
                                    <button
                                        className="bg-gray-300 w-8 h-8 rounded-md"
                                        onClick={() =>
                                            setComponentServings(component.id, servings + 1)
                                        }
                                    >
                                        +
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {ruleGroups.map((rule) => (
                <div key={rule.rule_id} className="flex flex-col gap-2">
                    <h2 className="font-bold">{rule.group_name}</h2>

                    <div className="flex flex-row flex-wrap gap-2">
                        {rule.options.map((option) => (
                            <OptionButton
                                key={option.key}
                                label={option.name}
                                upcharge={option.upcharge}
                                selected={option.selected}
                                onClick={option.toggle}
                            />
                        ))}
                    </div>

                    {rule.message() && (
                        <p className="text-sm text-red-500">{rule.message()}</p>
                    )}
                </div>
            ))}

            <div className="flex flex-col gap-2">
                <h2 className="font-bold">Comments</h2>
                <textarea
                    value={comments}
                    onChange={(e) => setComments(e.target.value)}
                    placeholder="Special instructions..."
                    className="p-2 rounded-md border resize-none"
                    rows={2}
                />
            </div>

            <div className="flex flex-row items-center gap-2">
                <button
                    className="bg-gray-300 w-8 h-8 rounded-md"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                >
                    -
                </button>
                <span className="w-8 text-center">{quantity}</span>
                <button
                    className="bg-gray-300 w-8 h-8 rounded-md"
                    onClick={() => setQuantity((q) => q + 1)}
                >
                    +
                </button>
            </div>

            <button
                disabled={!canSubmit}
                onClick={() => {
                    submit();
                    router.push("/checkout");
                }}
                className="bg-blue-500 text-white p-2 rounded-md hover:bg-blue-600 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
                {unmetRule
                    ? `Choose ${unmetRule.group_name}`
                    : `${isEditMode ? "Save changes" : "Add to cart"} — ${money(salePrice ?? price)}`}
            </button>
        </div>
    );
}

function OptionButton({
    label,
    upcharge,
    selected,
    onClick,
}: {
    label: string;
    upcharge: number;
    selected: boolean;
    onClick: () => void;
}) {
    return (
        <button
            onClick={onClick}
            className={`p-2 rounded-md border ${selected ? "bg-blue-500 text-white" : "bg-white"}`}
        >
            {label}
            {upcharge > 0 && ` +${money(upcharge)}`}
        </button>
    );
}
