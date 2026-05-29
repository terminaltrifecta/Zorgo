"use client";
import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useMenu, type MenuItem } from "@zorgo-website-core";
import { useItemCustomization } from "@zorgo-website-core";
import { menuItemNameToSlug } from "@zorgo/universal/utils/menuSlugs";
import type { ItemVariant, OrderItem, Rule, RuleComponent, RuleItem } from "@zorgo/universal/interfaces";
import { notFound } from "next/navigation";
import Image from "next/image";
import { MinusIcon, PlusIcon } from "lucide-react";

const MENU_FALLBACK_IMAGE = "/images/menu.png";

function resolveImage(imagePath: string | null | undefined): string {
    if (!imagePath) return MENU_FALLBACK_IMAGE;
    if (imagePath.startsWith("http://") || imagePath.startsWith("https://")) return imagePath;
    if (imagePath.startsWith("/")) return imagePath;
    return `https://dhnpoxorllfdobwftkyb.supabase.co/storage/v1/object/public/${imagePath}`;
}

function fmt(cents: number) {
    return `$${(cents / 100).toFixed(2)}`;
}

export default function MenuItemPage({
    params,
}: {
    params: Promise<{ slug: string }>;
}) {
    const { slug } = React.use(params);
    const router = useRouter();
    const { items } = useMenu();
    const [selectedVariant, setSelectedVariant] = useState<ItemVariant | null>(null);
    const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);

    const item = items.find((i: MenuItem) => menuItemNameToSlug(i.name) === slug) ?? null;

    // Keep selected variant synced with latest item payload.
    useEffect(() => {
        if (!item) {
            setSelectedVariant(null);
            return;
        }

        setSelectedVariant((prev) => {
            if (!item.variants?.length) return null;
            if (!prev) return item.variants[0] ?? null;

            const latestMatch = item.variants.find(
                (variant) => variant.item_id === prev.item_id,
            );

            return latestMatch ?? item.variants[0] ?? null;
        });
    }, [item]);

    useEffect(() => {
        const viewport = window.visualViewport;
        if (!viewport) return;

        const updateKeyboardState = () => {
            const keyboardHeight = window.innerHeight - viewport.height - viewport.offsetTop;
            setIsKeyboardOpen(keyboardHeight > 120);
        };

        updateKeyboardState();
        viewport.addEventListener("resize", updateKeyboardState);
        viewport.addEventListener("scroll", updateKeyboardState);

        return () => {
            viewport.removeEventListener("resize", updateKeyboardState);
            viewport.removeEventListener("scroll", updateKeyboardState);
        };
    }, []);

    const {
        workingItem,
        setWorkingItem,
        handleRuleSelection,
        handleComponentSelection,
        areAllRulesValid,
        getRuleValidationMessage,
        handleSubmit,
        currentPrice,
        discountedCurrentPrice,
        isEditMode,
    } = useItemCustomization({
        menuItem: item,
        variant: selectedVariant,
    });

    // Loading state — hooks already ran above
    if (items.length === 0) return <main className="min-h-screen bg-white" />;
    if (!item) notFound();

    const imageUrl = resolveImage(item.image_path);

    return (
        <div className={`relative min-h-[100dvh] bg-white ${isKeyboardOpen ? "pb-6" : "pb-[calc(5rem+env(safe-area-inset-bottom))]"}`}>
            <div className="relative w-full h-[400px] bg-gray-100 rounded-2xl overflow-hidden select-none">
                <Image src={imageUrl} alt={item.name} fill className="object-cover" />

            </div>

            <div className="fixed top-[calc(12vh+1rem)] left-4 z-[60]">
                <button
                    type="button"
                    onClick={() => (window.history.length > 1 ? router.back() : router.push("/menu"))}
                    className=" bg-white/80 backdrop-blur rounded-full w-12 h-12 p-2 shadow z-10 flex items-center justify-center"
                    aria-label="Back"
                >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                    </svg>
                </button>

            </div>

            {/* Content */}
            <div className="max-w-2xl mx-auto px-4 pt-6 space-y-8">
                {/* Title + price */}
                <div>
                    <h1 className="text-2xl font-extrabold text-zestia-red-500">{item.name}</h1>
                    {item.description && (
                        <p className="mt-1 text-gray-500 text-sm leading-relaxed">{item.description}</p>
                    )}
                    {selectedVariant && (
                        <p className="mt-2 font-bold text-lg">
                            {selectedVariant.display_price != null && selectedVariant.display_price < selectedVariant.price ? (
                                <>
                                    <span>{fmt(selectedVariant.display_price)}</span>
                                    <span className="ml-2 line-through text-gray-400 text-sm font-normal">
                                        {fmt(selectedVariant.price)}
                                    </span>
                                </>
                            ) : (
                                fmt(selectedVariant.price)
                            )}
                        </p>
                    )}
                </div>

                {/* Variant selection */}
                {item.variants && item.variants.length > 1 && (
                    <Section label="Select Type" badge="Required">
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                            {item.variants.map((variant) => {
                                const active = selectedVariant?.item_id === variant.item_id;
                                return (
                                    <button
                                        key={variant.item_id}
                                        type="button"
                                        onClick={() => setSelectedVariant(variant)}
                                        className={`flex flex-col items-center justify-center min-h-[4.5rem] p-3 rounded-xl border-2 text-center transition-colors ${active
                                            ? "border-zestia-red-500 bg-zestia-red-50 text-zestia-red-500"
                                            : "border-gray-200 text-gray-700 hover:border-gray-400"
                                            }`}
                                    >
                                        <span className="font-bold text-sm capitalize leading-tight">
                                            {variant.name}
                                        </span>
                                        {variant.display_price ? (
                                            <span className={`text-xs mt-0.5 ${active ? "text-zestia-red-400" : "text-gray-400"}`}>
                                                <span>{fmt(variant.display_price)}</span>
                                                {variant.display_price < variant.price && (
                                                    <span className="ml-1 line-through opacity-60">{fmt(variant.price)}</span>
                                                )}
                                            </span>
                                        ) : (
                                            <span className={`text-xs mt-0.5 ${active ? "text-zestia-red-400" : "text-gray-400"}`}>
                                                {fmt(variant.price)}
                                            </span>
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    </Section>
                )}

                {selectedVariant && workingItem && (
                    <>
                        {/* Included ingredients */}
                        {workingItem.components && workingItem.components.length > 0 && (
                            <Section label="Included Ingredients">
                                <div className="flex flex-col gap-2">
                                    {workingItem.components.map((component, index) => {
                                        const defaultQty = component.servings_per_item ?? 1;
                                        const isOn = (component.quantity_servings ?? defaultQty) > 0;
                                        return (
                                            <button
                                                key={index}
                                                type="button"
                                                onClick={() =>
                                                    handleComponentSelection(index, isOn ? 0 : defaultQty)
                                                }
                                                className={`w-full flex items-center justify-between text-left text-lg p-2 rounded-[8px] border transition-colors ${isOn
                                                    ? "bg-zestia-red-500 text-white border-zestia-red-500"
                                                    : "bg-white text-zestia-red-500 border-zestia-red-500"
                                                    }`}
                                            >
                                                <span className="flex-1">{component.name}</span>
                                                <input
                                                    type="checkbox"
                                                    checked={isOn}
                                                    readOnly
                                                    className="h-5 w-5 shrink-0 accent-zestia-red-500 pointer-events-none"
                                                    aria-hidden="true"
                                                />
                                            </button>
                                        );
                                    })}
                                </div>
                            </Section>
                        )}

                        {/* Rules */}
                        {(selectedVariant.rules || []).map((rule: Rule) => {
                            const ruleSelection = workingItem.selections?.find(
                                (s) => s.rule_id === rule.rule_id,
                            );
                            const selectedCount =
                                ruleSelection?.selections.reduce((acc, sel) => acc + sel.quantity, 0) ?? 0;
                            const validationMsg = getRuleValidationMessage(rule);
                            const badge =
                                rule.max_selection === 1
                                    ? "Pick 1"
                                    : `${selectedCount} / ${rule.max_selection}`;

                            return (
                                <Section key={rule.rule_id} label={rule.group_name} badge={badge}>
                                    {validationMsg && (
                                        <p className="text-amber-600 text-xs mb-2">{validationMsg}</p>
                                    )}
                                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                                        {rule.components?.map((component: RuleComponent) => {
                                            const active = ruleSelection?.selections.some(
                                                (sel) => sel.id === component.component_id && sel.type === "component",
                                            );
                                            return (
                                                <RuleOptionButton
                                                    key={component.component_id}
                                                    label={component.name}
                                                    upcharge={component.upcharge_price}
                                                    active={!!active}
                                                    onClick={() => handleRuleSelection(rule.rule_id!, component)}
                                                />
                                            );
                                        })}
                                        {rule.items?.map((ruleItem: RuleItem) => {
                                            const active = ruleSelection?.selections.some(
                                                (sel) => sel.id === ruleItem.item_id && sel.type === "item",
                                            );
                                            return (
                                                <RuleOptionButton
                                                    key={ruleItem.item_id}
                                                    label={ruleItem.name}
                                                    upcharge={ruleItem.upcharge_price}
                                                    active={!!active}
                                                    onClick={() =>
                                                        handleRuleSelection(rule.rule_id!, undefined, ruleItem)
                                                    }
                                                />
                                            );
                                        })}
                                    </div>
                                </Section>
                            );
                        })}

                        {/* Special instructions */}
                        <Section label="Special Instructions">
                            <textarea
                                placeholder="e.g. Extra napkins, no cutlery…"
                                value={workingItem.comments || ""}
                                onChange={(e) => setWorkingItem({ ...workingItem, comments: e.target.value })}
                                rows={3}
                                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-base md:text-sm resize-none focus:outline-none focus:ring-2 focus:ring-zestia-red-400"
                            />
                        </Section>
                    </>
                )}
            </div>

            {/* Sticky footer */}
            {selectedVariant && workingItem && !isKeyboardOpen && (
                <Footer
                    workingItem={workingItem}
                    setWorkingItem={setWorkingItem}
                    areAllRulesValid={areAllRulesValid}
                    handleSubmit={handleSubmit}
                    isEditMode={isEditMode}
                    discountedCurrentPrice={discountedCurrentPrice}
                    currentPrice={currentPrice

                    } />
            )}
        </div>
    );
}

function Footer({
    workingItem,
    setWorkingItem,
    areAllRulesValid,
    handleSubmit,
    isEditMode,
    discountedCurrentPrice,
    currentPrice
}: {
    workingItem: OrderItem,
    setWorkingItem: (item: OrderItem) => void,
    areAllRulesValid: () => boolean,
    handleSubmit: () => void,
    isEditMode: boolean,
    discountedCurrentPrice?: number,
    currentPrice: number,
}) {
    const router = useRouter();

    return (
        <div className="fixed bottom-0 left-0 right-0 h-[calc(5rem+env(safe-area-inset-bottom))] z-50">
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-black/40 backdrop-blur-sm shadow-lg"
            />
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-[env(safe-area-inset-bottom)] bg-black/40"
            />
            <div className="relative mx-auto flex items-center gap-3 h-20 px-4 py-3">
                {/* Quantity */}
                <QuantityStepper workingItem={workingItem} setWorkingItem={setWorkingItem} />
                {/* Add to cart */}
                <button
                    type="button"
                    disabled={!areAllRulesValid()}
                    onClick={() => {
                        handleSubmit();
                        router.push("/menu");
                    }}
                    className={`flex-1 py-3 rounded-full font-bold text-sm transition-colors ${areAllRulesValid()
                        ? "bg-zestia-red-500 text-white hover:bg-zestia-red-600"
                        : "bg-gray-200 text-gray-400 cursor-not-allowed"
                        }`}
                >
                    {areAllRulesValid()
                        ? isEditMode
                            ? `Update — ${fmt(discountedCurrentPrice ?? currentPrice)}`
                            : `Add to Cart — ${fmt(discountedCurrentPrice ?? currentPrice)}`
                        : "Complete Selection"}
                </button>
            </div>
        </div>

    )
}

function QuantityStepper({ workingItem, setWorkingItem }: { workingItem: OrderItem, setWorkingItem: (item: OrderItem) => void }) {
    return (
        <div className="flex items-center border bg-gray-200 rounded-full overflow-hidden shrink-0">
            <button
                type="button"
                onClick={() =>
                    workingItem.quantity > 1 &&
                    setWorkingItem({ ...workingItem, quantity: workingItem.quantity - 1 })
                }
                className="w-10 h-10 flex items-center justify-center text-lg font-bold text-gray-600 hover:bg-gray-100 disabled:opacity-30"
                disabled={workingItem.quantity <= 1}
            >
                <MinusIcon width={16} height={16} />
            </button>
            <span className="w-8 text-center font-bold text-sm">{workingItem.quantity}</span>
            <button
                type="button"
                onClick={() =>
                    setWorkingItem({ ...workingItem, quantity: workingItem.quantity + 1 })
                }
                className="w-10 h-10 flex items-center justify-center text-lg font-bold text-gray-600 hover:bg-gray-100"
            >
                <PlusIcon width={16} height={16} />
            </button>
        </div>

    )
}

function Section({
    label,
    badge,
    children,
}: {
    label: string;
    badge?: string;
    children: React.ReactNode;
}) {
    return (
        <div>
            <div className="flex items-center justify-between mb-3">
                <h2 className="font-bold text-gray-800">{label}</h2>
                {badge && (
                    <span className="text-xs font-medium text-gray-500 bg-gray-100 rounded-full px-2 py-0.5">
                        {badge}
                    </span>
                )}
            </div>
            {children}
        </div>
    );
}

function RuleOptionButton({
    label,
    upcharge,
    active,
    onClick,
}: {
    label: string;
    upcharge?: number;
    active: boolean;
    onClick: () => void;
}) {
    return (
        <button
            type="button"
            onClick={onClick}
            className={`flex flex-col items-center justify-center min-h-[4.5rem] p-3 rounded-xl border-2 text-center transition-colors ${active
                ? "border-zestia-red-500 bg-zestia-red-50 text-zestia-red-500"
                : "border-gray-200 text-gray-700 hover:border-gray-400"
                }`}
        >
            <span className="font-bold text-sm leading-tight">{label}</span>
            {upcharge != null && upcharge > 0 && (
                <span className={`text-xs mt-0.5 ${active ? "text-zestia-red-400" : "text-gray-400"}`}>
                    +${(upcharge / 100).toFixed(2)}
                </span>
            )}
        </button>
    );
}
