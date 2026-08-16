"use client";

import type { CustomizationRule } from "@zorgo/universal/interfaces";
import type { PortionScheme } from "@zorgo/universal/schemas";
import { parsePortionKey, portionLabel } from "@zorgo/universal/utils/portionUtils";
import { OptionButton } from "./OptionButton";
import { CLIENT_ITEM_FORM_SLOTS, money, type ClientItemFormSlots } from "./classes";

/** One rule group (toppings, sides, …) and its unmet-requirement message. */
export function RuleSection({
    rule,
    activeSection = null,
    divisions = 1,
    scheme,
    placeOption,
    slots = CLIENT_ITEM_FORM_SLOTS,
}: {
    rule: CustomizationRule;
    /** Section currently being edited, so a whole-item-only rule can say so. */
    activeSection?: number | null;
    /** How the item is currently cut, for the portion this section writes. */
    divisions?: number;
    /** Names the section an option sits on; omit when the item can't be cut. */
    scheme?: PortionScheme | null;
    /** Defaults to the option's own whole-item toggle. */
    placeOption?: (
        ruleId: number,
        baseKey: string,
        portion: string | null,
        max?: number,
    ) => void;
    slots?: ClientItemFormSlots;
}) {
    // a rule that can't be split ignores the active section entirely — you
    // can't have thin crust on one half
    const portion =
        rule.portionable && activeSection != null
            ? `${activeSection}/${divisions}`
            : null;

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
                        key={parsePortionKey(option.key).baseKey}
                        label={option.name}
                        subtext={
                            // where it sits beats what it costs — the price is
                            // already in the running total
                            option.portion && scheme
                                ? portionLabel(option.portion, scheme)
                                : option.upcharge > 0
                                  ? `+${money(option.upcharge)}`
                                  : undefined
                        }
                        selected={option.selected}
                        onClick={() =>
                            placeOption
                                ? placeOption(
                                      rule.rule_id,
                                      parsePortionKey(option.key).baseKey,
                                      portion,
                                      rule.max,
                                  )
                                : option.toggle()
                        }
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
