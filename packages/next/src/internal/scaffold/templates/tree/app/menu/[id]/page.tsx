"use client";
import { useParams, useRouter } from "next/navigation";
import { useItemCustomization } from "@zorgo/next";
import { Minus, Plus } from "lucide-react";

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
        <div className="flex flex-col gap-8 p-16 max-w-4xl mx-auto">
            <h1 className="text-4xl font-extrabold text-primary">
                {item.name}
            </h1>
            {item.description && (
                <p className="opacity-70 text-xl">{item.description}</p>
            )}

            {variants.length > 1 && (
                <div className="flex flex-col gap-2">
                    <h2 className="font-bold text-2xl">Variants</h2>
                    <div className="flex flex-row flex-wrap gap-2">
                        {variants.map((v) => (
                            <OptionButton
                                key={v.item_id}
                                label={`${v.name} — ${money(v.price)}`}
                                upcharge={0}
                                selected={v.item_id === variant.item_id}
                                onClick={() => setVariant(v)}
                            />
                        ))}
                    </div>
                </div>
            )}

            {(variant.components?.length ?? 0) > 0 && (
                <div className="flex flex-col gap-2">
                    <h2 className="font-bold text-2xl">Servings</h2>
                    {variant.components!.map((component) => {
                        const servings =
                            draft?.components?.find(
                                (c) => c.id === component.id,
                            )?.quantity_servings ??
                            component.servings_per_item ??
                            1;
                        return (
                            <div
                                key={component.id}
                                className="flex flex-row items-center justify-between gap-4 text-xl"
                            >
                                <p className="opacity-75">{component.name}</p>
                                <div className="flex flex-row items-center gap-2">
                                    <button
                                        className="bg-background-recessed text-foreground w-8 h-8 rounded-full flex items-center justify-center hover:bg-foreground hover:text-background transition-all duration-300 cursor-pointer"
                                        onClick={() =>
                                            setComponentServings(
                                                component.id,
                                                servings - 1,
                                            )
                                        }
                                    >
                                        <Minus className="h-4 w-4" />
                                    </button>
                                    <p className="w-12 font-semibold opacity-75 text-center">
                                        {servings}
                                    </p>
                                    <button
                                        className="bg-background-recessed text-foreground w-8 h-8 rounded-full flex items-center justify-center hover:bg-foreground hover:text-background transition-all duration-300 cursor-pointer"
                                        onClick={() =>
                                            setComponentServings(
                                                component.id,
                                                servings + 1,
                                            )
                                        }
                                    >
                                        <Plus className="h-4 w-4" />
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {ruleGroups.map((rule) => (
                <div key={rule.rule_id} className="flex flex-col gap-2">
                    <h2 className="font-bold text-2xl">{rule.group_name}</h2>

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
                <h2 className="font-bold text-2xl">Comments</h2>
                <textarea
                    value={comments}
                    onChange={(e) => setComments(e.target.value)}
                    placeholder="Special instructions..."
                    className="p-4 rounded-xl border-2 border-foreground/[15%] outline-none resize-none"
                    rows={2}
                />
            </div>

            <div className="flex flex-col gap-2">
                <h2 className="font-bold text-2xl">How many?</h2>
                <div className="flex flex-row items-center gap-4 text-xl">
                    <button
                        className="bg-background-recessed text-foreground w-8 h-8 rounded-full flex items-center justify-center hover:bg-foreground hover:text-background transition-all duration-300 cursor-pointer"
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    >
                        -
                    </button>
                    <p className="w-12 font-semibold opacity-75 text-center">
                        {quantity}
                    </p>
                    <button
                        className="bg-background-recessed text-foreground w-8 h-8 rounded-full flex items-center justify-center hover:bg-foreground hover:text-background transition-all duration-300 cursor-pointer"
                        onClick={() => setQuantity((q) => q + 1)}
                    >
                        +
                    </button>
                </div>
            </div>

            <button
                disabled={!canSubmit}
                onClick={() => {
                    submit();
                    router.push("/checkout");
                }}
                className="bg-primary text-primary-foreground p-4 rounded-xl text-lg font-semibold hover:bg-primary/80 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300"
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
            className={`p-3 px-4 rounded-xl text-lg border-2 border-foreground/[15%] cursor-pointer hover:translate-y-[-2px] transition-all duration-300 ${selected ? "bg-background-recessed border-transparent" : ""}`}
        >
            {label}
            {upcharge > 0 && ` +${money(upcharge)}`}
        </button>
    );
}
