"use client";

import { Button } from "@headlessui/react";
import { Edit } from "lucide-react";
import type { Rule } from "@zorgo";
import { twMerge } from "tailwind-merge";

/* -------------------------------------------------------------------------- */
/*                             Helper Functions                               */
/* -------------------------------------------------------------------------- */

export function ruleMessage(rule: Rule): string {
  let message = "";

  if (
    rule.min_selection === 0 &&
    rule.max_selection &&
    rule.max_selection > 0
  ) {
    message = "Select up to " + rule.max_selection;
  } else if (
    rule.min_selection > 0 &&
    rule.max_selection === rule.min_selection
  ) {
    message = "Select " + rule.min_selection;
  } else if (
    rule.min_selection > 0 &&
    rule.max_selection &&
    rule.max_selection > rule.min_selection &&
    rule.max_selection > 10
  ) {
    message = "Select at least " + rule.min_selection;
  } else if (rule.max_selection && rule.max_selection <= 10) {
    message =
      "Select between " +
      rule.min_selection +
      " and " +
      rule.max_selection +
      ".";
  }

  return message;
}

/* -------------------------------------------------------------------------- */
/*                               RuleButton                                   */
/* -------------------------------------------------------------------------- */

export interface RuleButtonProps {
  rule: Rule;
  parentType:
    | "item"
    | "variant"
    | "category"
    | "catering_tray"
    | "catering_individual";
  parentName: string;
  parentId: number;
  onClick: (rule: Rule) => void;
  readOnly?: boolean;
}

export function RuleButton({
  rule,
  parentType,
  parentName,
  parentId,
  onClick,
  readOnly,
}: RuleButtonProps) {
  const message = ruleMessage(rule);

  let subtext = "";
  if (parentType === "variant") {
    subtext = `Only ${parentName || "this variant"}`;
  } else if (parentType === "item") {
    subtext = parentName ? `Only ${parentName}` : "Applies to this item only";
  } else if (parentType === "category") {
    subtext = `Applies to all ${parentName}`;
  } else if (
    parentType === "catering_tray" ||
    parentType === "catering_individual"
  ) {
    subtext = ``;
  }

  return (
    <Button
      className={twMerge(
        "rounded-2xl bg-lighterBg border-2 border-transparent hover:border-faintWhite transition-all w-full p-4 flex justify-between items-center gap-4",
        // (parentType === "item" || parentType === "variant") &&
        // 	"border border-zirple-100",
        readOnly && "opacity-50 cursor-not-allowed"
      )}
      onClick={() => onClick?.(rule)}
    >
      <div className="grid text-left">
        <h3 className="font-bold">{rule.group_name}</h3>
        <h4 className="text-white/60">{message}</h4>
      </div>

      <div className="flex items-center gap-3">
        <h3 className="text-white/50 hidden md:block">{subtext}</h3>
        <Edit className="text-white/80" />
      </div>
    </Button>
  );
}
