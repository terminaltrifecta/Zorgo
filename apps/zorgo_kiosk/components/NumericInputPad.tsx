import { useEffect, useMemo, useState } from "react";
import { View, TouchableOpacity, StyleSheet, Text } from "react-native";
import NumberInputBox from "./NumberInputBox";
import NumpadKey from "./NumpadKey";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";

interface NumericInputPadProps {
    numberOfInputs: number;
    onSuccess: (input: string) => void | Promise<void>;
    correctSequence?: number[];
    placeholder?: string
}

const buildInitialState = (length: number) => Array(length).fill(-1);

const NumericInputPad = ({
    numberOfInputs,
    onSuccess,
    correctSequence,
    placeholder
}: NumericInputPadProps) => {
    const [inputs, setInputs] = useState<number[]>(() => buildInitialState(numberOfInputs));
    let inputString = inputs.join("").replaceAll("-1","");
    if(placeholder && inputString == "") inputString = placeholder;

    useEffect(() => {
        setInputs(buildInitialState(numberOfInputs));
    }, [numberOfInputs]);

    const isComplete = useMemo(() => inputs.every((value) => value !== -1), [inputs]);

    const resetInputs = () => {
        setInputs(buildInitialState(numberOfInputs));
    };

    const handleDigitPress = (digit: number) => {
        const nextIndex = inputs.indexOf(-1);
        if (nextIndex === -1) {
            return;
        }

        const nextInputs = [...inputs];
        nextInputs[nextIndex] = digit;
        setInputs(nextInputs);
    };

    const handleBackspace = () => {
        let nextIndex = inputs.indexOf(-1);
        if (nextIndex === 0) {
            return;
        }

        if (nextIndex === -1) {
            nextIndex = inputs.length;
        }

        const nextInputs = [...inputs];
        nextInputs[nextIndex - 1] = -1;
        setInputs(nextInputs);
    };

    const handleSubmit = async () => {
        if (!isComplete) {
            return;
        }

        const inputString = inputs.join("");

        if (correctSequence) {
            const expected = correctSequence.join("");
            if (inputString !== expected) {
                resetInputs();
                return;
            }
        }

        await onSuccess(inputString);
    };

    const keypadRows = useMemo(
        () => [
            [1, 2, 3],
            [4, 5, 6],
            [7, 8, 9],
            [-1, 0, 12],
        ],
        []
    );

    const renderKey = (value: number) => {
        const isSubmitKey = value === 12;
        const keyValue = isSubmitKey ? (isComplete ? 11 : 10) : value;

        const onPress = () => {
            if (isSubmitKey) {
                handleSubmit();
                return;
            }

            if (value === -1) {
                handleBackspace();
                return;
            }

            handleDigitPress(value);
        };

        return (
            <AnimatedButton onPress={onPress}>
                {keyValue != 10 && (<View
                    key={value}
                    className="rounded-[20px] overflow-hidden m-2"
                    style={keyValue == 11?{elevation:5}:{}}
                >
                    <NumpadKey number={keyValue} />
                </View>)}
            </AnimatedButton>
        );
    };

    return (
        <View className="items-center">
            
            <Text className={`text-5xl text-center text-fontColor ${(placeholder && inputString == placeholder)?"opacity-50":"opacity-75 font-bold"}`}>{inputString}</Text>
            

            <View className="mt-[80px]">
                {keypadRows.map((row, rowIndex) => (
                    <View key={rowIndex} className="flex-row">
                        {row.map(renderKey)}
                    </View>
                ))}
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    shadow: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.25,
        shadowRadius: 10,
        elevation: 10,
    },
});

export default NumericInputPad;

