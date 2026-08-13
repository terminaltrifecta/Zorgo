"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useItemCustomization, useMenu } from "@zorgo/universal/hooks/hooks";
import type { OrderItem } from "@zorgo/universal/interfaces";
import { Breadcrumbs } from "./Breadcrumbs";
import { CommentsSection } from "./CommentsSection";
import { ComponentsSection } from "./ComponentsSection";
import { PortionSection } from "./PortionSection";
import { QuantitySection } from "./QuantitySection";
import { RuleSection } from "./RuleSection";
import { SubmitButton } from "./SubmitButton";
import { VariantSection } from "./VariantSection";
import {
    mergeClientItemFormItemClasses,
    type ClientItemFormItemClasses,
} from "./classes";

/**
 * The stock item form. Every section here is exported on its own — a site that
 * wants its own layout composes these instead of forking the file.
 */
export function ClientItemForm({
    baseItemId,
    seed,
    editIndex,
    itemClasses,
    onSubmitSuccess,
}: {
    baseItemId: number;
    seed?: OrderItem;
    editIndex?: number;
    itemClasses?: ClientItemFormItemClasses;
    /** Defaults to navigating back to /menu. */
    onSubmitSuccess?: () => void;
}) {
    const router = useRouter();
    const slots = mergeClientItemFormItemClasses(itemClasses);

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
        portionScheme,
        placeOption,
        recutSelections,
    } = useItemCustomization(baseItemId, seed, editIndex);

    const { categories } = useMenu();

    // how the item is cut and which section is being edited are this form's
    // cursor, not order data — a portion only exists as a string on a row
    const [cut, setCut] = useState(1);
    const [activeSection, setActiveSection] = useState<number | null>(null);
    const divisions = portionScheme
        ? Math.min(Math.max(cut, portionScheme.min_divisions), portionScheme.max_divisions)
        : 1;

    if (!item) {
        return <div className={slots.notFound}>Item not found.</div>;
    }

    const category = categories.find((c) => c.category_id === item.category_id);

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

            <VariantSection
                variants={variants}
                variant={variant}
                setVariant={setVariant}
                slots={slots}
            />

            <ComponentsSection
                variant={variant}
                draft={draft}
                setComponentServings={setComponentServings}
                activeSection={activeSection}
                divisions={divisions}
                scheme={portionScheme}
                slots={slots}
            />

            {portionScheme && (
                <PortionSection
                    scheme={portionScheme}
                    divisions={divisions}
                    activeSection={activeSection}
                    setActiveSection={setActiveSection}
                    setDivisions={(next) => {
                        recutSelections(next);
                        setCut(next);
                        // an uncut item has no section to edit
                        setActiveSection((s) =>
                            s != null && (next === 1 || s > next) ? null : s,
                        );
                    }}
                    slots={slots}
                />
            )}

            {ruleGroups.map((rule) => (
                <RuleSection
                    key={rule.rule_id}
                    rule={rule}
                    activeSection={activeSection}
                    divisions={divisions}
                    scheme={portionScheme}
                    placeOption={placeOption}
                    slots={slots}
                />
            ))}

            <CommentsSection
                comments={comments}
                setComments={setComments}
                slots={slots}
            />

            <QuantitySection
                quantity={quantity}
                setQuantity={setQuantity}
                slots={slots}
            />

            <SubmitButton
                canSubmit={canSubmit}
                unmetRule={unmetRule}
                price={price}
                salePrice={salePrice}
                isEditMode={isEditMode}
                onSubmit={() => {
                    submit();
                    if (onSubmitSuccess) onSubmitSuccess();
                    else router.push("/menu");
                }}
                slots={slots}
            />
        </div>
    );
}
