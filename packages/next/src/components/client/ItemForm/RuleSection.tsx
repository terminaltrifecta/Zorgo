"use client";

import type { CustomizationRule } from "@zorgo/universal/interfaces";
import { OptionButton } from "./OptionButton";
import { CLIENT_ITEM_FORM_SLOTS, money, type ClientItemFormSlots } from "./classes";

/** One rule group (toppings, sides, …) and its unmet-requirement message. */
export function RuleSection({
    rule,
    activeSection = null,
    slots = CLIENT_ITEM_FORM_SLOTS,
}: {
    rule: CustomizationRule;
    /** Section currently being edited, so a whole-item-only rule can say so. */
    activeSection?: number | null;
    slots?: ClientItemFormSlots;
}) {
    return (
        <div className={slots.section}>
            <h2 className={slots.sectionTitle}>
                {rule.group_name}
                {/* a section is active but this rule can't be split —
                    say so rather than silently applying it to everything */}
                {activeSection != null && !rule.portionable && (
                    <span className={slots.portionHint}> — whole item only</span>
                )}
            </h2>

            <div className={slots.optionsRow}>
                {rule.options.map((option) => (
                    <OptionButton
                        key={option.key}
                        label={option.name}
                        subtext={
                            option.coveredWhole && option.portion
                                ? "On whole item"
                                : option.upcharge > 0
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
    );
}
