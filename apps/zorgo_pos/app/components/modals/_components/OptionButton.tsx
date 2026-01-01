import { View, Text, StyleSheet } from "react-native";
import AnimatedButton from "../../AnimatedButton";
import { OrderComponent, RuleItem, RuleComponent } from "@zorgo/universal/interfaces";

interface OptionButtonProps {
    type: "ruleComponent" | "ruleItem" | "component";
    onPress: () => void;
    toggled: boolean;
    ruleComponent?: RuleComponent;
    ruleItem?: RuleItem;
    orderComponent?: OrderComponent;
    upcharge?: number;
    showRemoved?: boolean;
}

/**
 * Unified button component for rule options and default components.
 * Renders a uniform button that can be toggled (purple when active).
 */
export default function OptionButton({
    type,
    onPress,
    toggled,
    ruleComponent,
    ruleItem,
    orderComponent,
    upcharge,
    showRemoved = false,
}: OptionButtonProps) {
    // Determine the name based on type
    const name = ruleComponent?.name || ruleItem?.name || orderComponent?.name || "";
    const displayUpcharge = upcharge ?? ruleComponent?.upcharge_price ?? ruleItem?.upcharge_price ?? 0;

    return (
        <View style={styles.cell}>
            <AnimatedButton
                style={styles.button}
                onPress={onPress}
                toggled={toggled}
                text={name}
            >
                {displayUpcharge > 0 && (
                    <Text style={[styles.upcharge, toggled && styles.upchargeToggled]}>
                        +${(displayUpcharge / 100).toFixed(2)}
                    </Text>
                )}
            </AnimatedButton>
        </View>
    );
}

const styles = StyleSheet.create({
    cell: {
        width: "25%",
        padding: 6,
    },
    button: {
        width: "100%",
        paddingVertical: 14,
        paddingHorizontal: 8,
        borderRadius: 12,
        backgroundColor: "rgb(243, 244, 246)",
        alignItems: "center",
        justifyContent: "center",
        minHeight: 70,
        shadowColor: "rgb(0, 0, 0)",
        elevation: 10,
    },
    upcharge: {
        fontSize: 12,
        fontWeight: "600",
        color: "rgb(34, 197, 94)",
        marginTop: 4,
    },
    upchargeToggled: {
        color: "rgba(255, 255, 255, 0.8)",
    },

});
