"use client";

import { Minus, Plus } from "lucide-react";
import { useItemCustomization, useMenu } from "@zorgo/universal/hooks/hooks";
import type { OrderItem } from "@zorgo/universal/interfaces";
import { Breadcrumbs } from "./Breadcrumbs";

function cn(...parts: Array<string | undefined>) {
    return parts.filter(Boolean).join(" ");
}

function money(cents: number) {
    return `$${(cents / 100).toFixed(2)}`;
}

/** Per-slot Tailwind classes for the item customization form. */
export type ItemCustomizationFormItemClasses = Partial<{
    baseContainer: string;
    title: string;
    description: string;
    section: string;
    sectionTitle: string;
    optionsRow: string;
    optionButton: string;
    optionButtonSelected: string;
    optionButtonUnselected: string;
    optionButtonLabel: string;
    optionButtonUpcharge: string;
    servingsRow: string;
    servingsLabel: string;
    servingsControls: string;
    incrementButton: string;
    servingsValue: string;
    ruleError: string;
    commentsTextarea: string;
    quantityRow: string;
    submitButton: string;
    notFound: string;
}>;

/**
 * Structural / theme defaults. Merged with `itemClasses` via
 * {@link mergeItemCustomizationFormItemClasses}.
 */
export const ITEM_CUSTOMIZATION_FORM_DEFAULT_ITEM_CLASSES: Required<ItemCustomizationFormItemClasses> =
    {
        baseContainer: "flex flex-col gap-8",
        title: "text-4xl font-extrabold text-primary",
        description: "opacity-70 text-xl",
        section:
            "flex flex-col gap-2 shadow-sm rounded-xl p-4 bg-background-elevated border-3 border-foreground/[15%]",
        sectionTitle: "font-bold text-2xl py-4",
        optionsRow: "flex flex-row flex-wrap gap-2",
        optionButton:
            "flex flex-col items-start gap-0.5 p-3 px-4 rounded-xl border-3 text-lg hover:translate-y-[-2px] transition-all duration-300",
        optionButtonSelected: "bg-background-recessed border-transparent",
        optionButtonUnselected:
            "bg-background-elevated border-foreground/[15%]",
        optionButtonLabel: "font-semibold leading-tight",
        optionButtonUpcharge: "opacity-60",
        servingsRow: "flex flex-row items-center justify-between gap-4 text-xl",
        servingsLabel: "opacity-75",
        servingsControls: "flex flex-row items-center gap-2",
        incrementButton:
            "bg-background text-foreground w-10 h-10 rounded-xl flex items-center justify-center hover:bg-foreground hover:text-background transition-all duration-300",
        servingsValue: "w-8 md:w-12 font-semibold opacity-75 text-center",
        ruleError: "text-sm text-red-500",
        commentsTextarea:
            "p-4 rounded-xl border-3 border-foreground/[15%] outline-none resize-none",
        quantityRow: "flex flex-row items-center gap-4 text-xl",
        submitButton:
            "bg-primary text-primary-foreground p-4 rounded-xl text-lg font-semibold hover:bg-primary/80 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300",
        notFound: "",
    };

export function mergeItemCustomizationFormItemClasses(
    overrides?: ItemCustomizationFormItemClasses,
) {
    const d = ITEM_CUSTOMIZATION_FORM_DEFAULT_ITEM_CLASSES;
    return {
        baseContainer: cn(d.baseContainer, overrides?.baseContainer),
        title: cn(d.title, overrides?.title),
        description: cn(d.description, overrides?.description),
        section: cn(d.section, overrides?.section),
        sectionTitle: cn(d.sectionTitle, overrides?.sectionTitle),
        optionsRow: cn(d.optionsRow, overrides?.optionsRow),
        optionButton: cn(d.optionButton, overrides?.optionButton),
        optionButtonSelected: cn(
            d.optionButtonSelected,
            overrides?.optionButtonSelected,
        ),
        optionButtonUnselected: cn(
            d.optionButtonUnselected,
            overrides?.optionButtonUnselected,
        ),
        optionButtonLabel: cn(
            d.optionButtonLabel,
            overrides?.optionButtonLabel,
        ),
        optionButtonUpcharge: cn(
            d.optionButtonUpcharge,
            overrides?.optionButtonUpcharge,
        ),
        servingsRow: cn(d.servingsRow, overrides?.servingsRow),
        servingsLabel: cn(d.servingsLabel, overrides?.servingsLabel),
        servingsControls: cn(d.servingsControls, overrides?.servingsControls),
        incrementButton: cn(d.incrementButton, overrides?.incrementButton),
        servingsValue: cn(d.servingsValue, overrides?.servingsValue),
        ruleError: cn(d.ruleError, overrides?.ruleError),
        commentsTextarea: cn(d.commentsTextarea, overrides?.commentsTextarea),
        quantityRow: cn(d.quantityRow, overrides?.quantityRow),
        submitButton: cn(d.submitButton, overrides?.submitButton),
        notFound: cn(d.notFound, overrides?.notFound),
    };
}

export function ItemCustomizationForm({
    baseItemId,
    seed,
    editIndex,
    itemClasses,
    onSubmitSuccess,
}: {
    baseItemId: number;
    seed?: OrderItem;
    editIndex?: number;
    itemClasses?: ItemCustomizationFormItemClasses;
    onSubmitSuccess?: () => void;
}) {
    const slots = mergeItemCustomizationFormItemClasses(itemClasses);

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
    } = useItemCustomization(baseItemId, seed, editIndex);

    const { categories } = useMenu();

    if (!item) {
        return <div className={slots.notFound}>Item not found.</div>;
    }

    const category = categories.find(
        (c) => c.category_id === item.category_id,
    );

    return (
        <div className={slots.baseContainer}>
            <Breadcrumbs
                items={[
                    { label: "Menu", href: "/menu" },
                    ...(category ? [{ label: category.name }] : []),
                    { label: item.name },
                ]}
            />
            <h1 className={slots.title}>{item.name}</h1>
            {item.description && (
                <p className={slots.description}>{item.description}</p>
            )}

            {variants.length > 1 && (
                <div className={slots.section}>
                    <h2 className={slots.sectionTitle}>Variants</h2>
                    <div className={slots.optionsRow}>
                        {variants.map((v) => (
                            <OptionButton
                                key={v.item_id}
                                label={v.name}
                                subtext={money(v.price)}
                                selected={v.item_id === variant.item_id}
                                onClick={() => setVariant(v)}
                                slots={slots}
                            />
                        ))}
                    </div>
                </div>
            )}

            {(variant.components?.length ?? 0) > 0 && (
                <div className={slots.section}>
                    <h2 className={slots.sectionTitle}>Servings</h2>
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
                                className={slots.servingsRow}
                            >
                                <p className={slots.servingsLabel}>
                                    {component.name}
                                </p>
                                <div className={slots.servingsControls}>
                                    <button
                                        type="button"
                                        className={slots.incrementButton}
                                        onClick={() =>
                                            setComponentServings(
                                                component.id,
                                                servings - 1,
                                            )
                                        }
                                    >
                                        <Minus className="h-4 w-4" />
                                    </button>
                                    <p className={slots.servingsValue}>
                                        {servings}
                                    </p>
                                    <button
                                        type="button"
                                        className={slots.incrementButton}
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
                <div key={rule.rule_id} className={slots.section}>
                    <h2 className={slots.sectionTitle}>{rule.group_name}</h2>

                    <div className={slots.optionsRow}>
                        {rule.options.map((option) => (
                            <OptionButton
                                key={option.key}
                                label={option.name}
                                subtext={
                                    option.upcharge > 0
                                        ? `+${money(option.upcharge)}`
                                        : undefined
                                }
                                selected={option.selected}
                                onClick={option.toggle}
                                slots={slots}
                            />
                        ))}
                    </div>

                    {rule.message() && (
                        <p className={slots.ruleError}>{rule.message()}</p>
                    )}
                </div>
            ))}

            <div className={slots.section}>
                <h2 className={slots.sectionTitle}>Comments</h2>
                <textarea
                    value={comments}
                    onChange={(e) => setComments(e.target.value)}
                    placeholder="Special instructions..."
                    className={slots.commentsTextarea}
                    rows={2}
                />
            </div>

            <div className={slots.section}>
                <h2 className={slots.sectionTitle}>How many?</h2>
                <div className={slots.quantityRow}>
                    <button
                        type="button"
                        className={slots.incrementButton}
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    >
                        <Minus className="h-4 w-4" />
                    </button>
                    <p className={slots.servingsValue}>{quantity}</p>
                    <button
                        type="button"
                        className={slots.incrementButton}
                        onClick={() => setQuantity((q) => q + 1)}
                    >
                        <Plus className="h-4 w-4" />
                    </button>
                </div>
            </div>

            <button
                type="button"
                disabled={!canSubmit}
                onClick={() => {
                    submit();
                    onSubmitSuccess?.();
                }}
                className={slots.submitButton}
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
    subtext,
    selected,
    onClick,
    slots,
}: {
    label: string;
    subtext?: string;
    selected: boolean;
    onClick: () => void;
    slots: ReturnType<typeof mergeItemCustomizationFormItemClasses>;
}) {
    return (
        <button
            type="button"
            onClick={onClick}
            className={cn(
                slots.optionButton,
                selected
                    ? slots.optionButtonSelected
                    : slots.optionButtonUnselected,
            )}
        >
            <span className={slots.optionButtonLabel}>{label}</span>
            {subtext && (
                <span className={slots.optionButtonUpcharge}>{subtext}</span>
            )}
        </button>
    );
}
