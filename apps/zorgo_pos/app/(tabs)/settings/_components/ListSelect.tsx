import { View, Text, Pressable } from "react-native";
import { twMerge } from "tailwind-merge";

interface ListSelectProps {
    itemNames: string[];
    itemFunctions: (() => void)[];
    selectedItem?: number;
    selectedItems?: number[];
    selectedTerm: string;
    selectedTermsByIndex?: Record<number, string>;
}

export default function ListSelect(props: ListSelectProps) {
    const selectedSet = new Set(props.selectedItems || []);

    return (
        <View
            className="w-[500px] border-2 border-faintWhite rounded-xl bg-primaryBg overflow-hidden"
            style={{ elevation: 5 }}
        >
            {props.itemNames.map((item, index) => (
                <Pressable
                    key={index}
                    onPress={props.itemFunctions[index]}
                    className={twMerge(
                        "p-4 py-3 flex-row items-center justify-between border-b-2 border-faintWhite",
                        (props.selectedItem === index || selectedSet.has(index))
                            ? "bg-lighterBg"
                            : "bg-primaryBg",

                        index === props.itemNames.length - 1 &&
                            "border-transparent",
                    )}
                >
                    <Text
                        className={twMerge(
                            "text-white text-xl font-semibold",
                            (props.selectedItem === index || selectedSet.has(index))
                                ? "opacity-100"
                                : "opacity-50",
                        )}
                    >
                        {item}
                    </Text>

                    {(props.selectedItem === index || selectedSet.has(index)) && (
                        <Text className="text-white text-xl opacity-50">
                            {props.selectedTermsByIndex?.[index] || props.selectedTerm}
                        </Text>
                    )}
                </Pressable>
            ))}
        </View>
    );
}
