import { Pressable, Text, View } from "react-native";
import type { Rule } from "@zorgo/universal/interfaces";
import { Pencil } from "lucide-react-native";
import { modalListRowPressableClassName } from "./modalLayout";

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
    }

    return (
        <Pressable
            className={`${modalListRowPressableClassName} ${readOnly ? "opacity-50" : ""}`}
            onPress={() => onClick(rule)}
            disabled={readOnly}
        >
            <View className="flex-1 gap-1">
                <Text className="text-white font-bold text-lg">
                    {rule.group_name}
                </Text>
                <Text className="text-white/60">{message}</Text>
                {subtext ? (
                    <Text className="text-white/50 text-sm">{subtext}</Text>
                ) : null}
            </View>
            <Pencil color="rgba(255,255,255,0.8)" size={20} />
        </Pressable>
    );
}
