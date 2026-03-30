import { useState, useMemo } from "react";
import { View, Text, Pressable } from "react-native";
import Slider from "@react-native-community/slider";

export type SplitMode = "percent" | "nway" | "dollar";

export interface SplitLeg {
    amount: number; // cents
    method: "cash" | "card" | null;
    paid: boolean;
}


function equalPercents(n: number): number[] {
    if (n <= 0) return [];
    const base = Math.floor(100 / n);
    let rem = 100 - base * n;
    return Array.from({ length: n }, (_, i) => base + (i < rem ? 1 : 0));
}

function redistributePercents(pcts: number[], changedIndex: number, newValue: number): number[] {
    const n = pcts.length;
    const v = Math.max(0, Math.min(100, Math.round(newValue)));
    const others = n - 1;
    if (others <= 0) return [v];
    const remaining = 100 - v;
    const out = new Array<number>(n).fill(0);
    out[changedIndex] = v;
    const base = Math.floor(remaining / others);
    let leftover = remaining - base * others;
    for (let j = 0; j < n; j++) {
        if (j === changedIndex) continue;
        out[j] = base + (leftover > 0 ? 1 : 0);
        if (leftover > 0) leftover--;
    }
    return out;
}

function equalSplitCents(totalCents: number, n: number): number[] {
    if (n <= 0) return [];
    const each = Math.floor(totalCents / n);
    const remainder = totalCents - each * n;
    return Array.from({ length: n }, (_, i) => each + (i === n - 1 ? remainder : 0));
}


export default function SplitTypeSelector({ total, onConfirm }: {
    total: number;
    onConfirm: (legs: SplitLeg[]) => void;
}) {
    const [mode, setMode] = useState<SplitMode>("nway");
    const [nWay, setNWay] = useState(2);
    const [percents, setPercents] = useState<number[]>(() => equalPercents(2));
    const [dollarCents, setDollarCents] = useState<number[]>(() => equalSplitCents(total, 2));

    const DOLLAR_STEP = 25;

    const addSplit = () => {
        setPercents(p => equalPercents(p.length + 1));
        setDollarCents(d => equalSplitCents(total, d.length + 1));
    };

    const removeSplit = (i: number) => {
        setPercents(p => equalPercents(p.filter((_, idx) => idx !== i).length));
        setDollarCents(d => equalSplitCents(total, d.filter((_, idx) => idx !== i).length));
    };

    const handlePercentSlider = (index: number, value: number) => {
        setPercents(p => redistributePercents(p, index, value));
    };

    const adjustDollarLeg = (index: number, delta: number) => {
        setDollarCents(prev =>
            prev.map((c, idx) => (idx === index ? Math.max(0, c + delta) : c))
        );
    };

    const legs = useMemo((): SplitLeg[] => {
        if (mode === "nway") {
            const each = Math.floor(total / nWay);
            const remainder = total - each * nWay;
            return Array.from({ length: nWay }, (_, i) => ({
                amount: each + (i === nWay - 1 ? remainder : 0),
                method: null,
                paid: false,
            }));
        }
        if (mode === "percent") {
            return percents.map(pct => ({
                amount: Math.round((pct / 100) * total),
                method: null,
                paid: false,
            }));
        }
        return dollarCents.map(a => ({ amount: a, method: null, paid: false }));
    }, [mode, nWay, percents, dollarCents, total]);

    const legsTotal = legs.reduce((s, l) => s + l.amount, 0);
    const dollarAllocated = dollarCents.reduce((s, c) => s + c, 0);
    const dollarRemaining = total - dollarAllocated;

    const valid =
        legs.length >= 2 &&
        legs.every(l => l.amount > 0) &&
        (mode === "dollar" ? legsTotal === total : true);

    const poolColorClass =
        dollarRemaining === 0
            ? "text-green-400"
            : dollarRemaining < 0
                ? "text-red-400"
                : "text-white opacity-60";

    return (
        <View className="flex-1 p-8" style={{ backgroundColor: "#32323C" }}>
            <View className="gap-4 flex-1 justify-end items-center w-full">
                <Text className="text-white text-center opacity-75 text-lg">Splitting</Text>
                <Text className="text-[128px] font-semibold text-white text-center">
                    ${(total / 100).toFixed(2)}
                </Text>
            </View>

            <View className="flex-row gap-4 p-4 items-start border-faintWhite justify-center flex-1 min-h-0">
                <View className="flex-1 flex-col gap-4 items-stretch justify-end max-w-3xl w-full self-center">
                    {/* Mode tabs */}
                    <View className="flex-row justify-center gap-3 flex-wrap">
                        {(["nway"] as SplitMode[]).map(m => (
                            <Pressable
                                key={m}
                                onPress={() => setMode(m)}
                                className={`rounded-xl px-5 py-2 border-2 ${mode === m ? "bg-primary border-primary" : "bg-lighterBg border-faintWhite"}`}
                            >
                                <Text className="text-white font-semibold">
                                    {m === "nway" ? "Split N ways" : m === "percent" ? "By %" : "By $"}
                                </Text>
                            </Pressable>
                        ))}
                    </View>

                    {/* N-way */}
                    {mode === "nway" && (
                        <View className="items-center gap-4">
                            <Text className="text-white opacity-75">Number of ways</Text>
                            <View className="flex-row items-center gap-6">
                                <Pressable
                                    onPress={() => setNWay(n => Math.max(2, n - 1))}
                                    className="bg-lighterBg border-2 border-faintWhite rounded-full w-12 h-12 items-center justify-center"
                                >
                                    <Text className="text-white text-2xl">−</Text>
                                </Pressable>
                                <Text className="text-white text-4xl font-semibold">{nWay}</Text>
                                <Pressable
                                    onPress={() => setNWay(n => Math.min(8, n + 1))}
                                    className="bg-lighterBg border-2 border-faintWhite rounded-full w-12 h-12 items-center justify-center"
                                >
                                    <Text className="text-white text-2xl">+</Text>
                                </Pressable>
                            </View>
                            <View className="flex-row flex-wrap justify-center gap-2">
                                {legs.map((l, i) => (
                                    <View
                                        key={i}
                                        className="rounded-full px-4 py-2 bg-lighterBg border-2 border-faintWhite"
                                    >
                                        <Text className="text-white font-semibold">
                                            Part {i + 1}  ${(l.amount / 100).toFixed(2)}
                                        </Text>
                                    </View>
                                ))}
                            </View>
                        </View>
                    )}

                    {/* Percent */}
                    {mode === "percent" && (
                        console.log("UHGHIDFHIJDFIIHH MODE PERCENT"),
                        <View className="gap-3 w-full">
                            {percents.map((pct, i) => (
                                <View key={i} className="w-full flex-row items-center gap-3">
                                    <View className="bg-lighterBg rounded-xl px-4 py-2 flex-shrink">
                                        <Text className="text-white font-semibold">
                                            Part {i + 1}  {pct}%  =  ${(legs[i].amount / 100).toFixed(2)}
                                        </Text>
                                    </View>
                                    <Slider
                                        style={{ flex: 1, minWidth: 80, height: 40 }}
                                        minimumValue={0}
                                        maximumValue={100}
                                        step={1}
                                        value={pct}
                                        onValueChange={v => handlePercentSlider(i, v)}
                                        minimumTrackTintColor="#ffffffcc"
                                        maximumTrackTintColor="#ffffff33"
                                        thumbTintColor="#fff"
                                    />
                                    {percents.length > 2 && (
                                        <Pressable onPress={() => removeSplit(i)}>
                                            <View className="bg-red-900 border border-red-600 rounded-full px-3 py-1">
                                                <Text className="text-white font-semibold text-sm">✕</Text>
                                            </View>
                                        </Pressable>
                                    )}
                                </View>
                            ))}
                            <Pressable onPress={addSplit} className="w-full bg-lighterBg border-2 border-faintWhite rounded-xl py-3 mt-1">
                                <Text className="text-white font-semibold text-center">+ Add split</Text>
                            </Pressable>
                        </View>
                    )}

                    {/* Dollar */}
                    {mode === "dollar" && (
                        <View className="gap-3 w-full">
                            <Text className={`text-center text-lg font-semibold ${poolColorClass}`}>
                                ${(Math.abs(dollarRemaining) / 100).toFixed(2)} {dollarRemaining < 0 ? "over" : "remaining"}
                            </Text>
                            {dollarCents.map((cents, i) => (
                                <View key={i} className="flex-row items-center gap-3 justify-center flex-wrap">
                                    <Pressable
                                        onPress={() => adjustDollarLeg(i, -DOLLAR_STEP)}
                                        className="rounded-full w-10 h-10 bg-lighterBg border-2 border-faintWhite items-center justify-center"
                                    >
                                        <Text className="text-white text-xl">−</Text>
                                    </Pressable>
                                    <Text className="text-white font-semibold text-lg min-w-[100px] text-center">
                                        Part {i + 1}  ${(cents / 100).toFixed(2)}
                                    </Text>
                                    <Pressable
                                        onPress={() => adjustDollarLeg(i, DOLLAR_STEP)}
                                        className="rounded-full w-10 h-10 bg-lighterBg border-2 border-faintWhite items-center justify-center"
                                    >
                                        <Text className="text-white text-xl">+</Text>
                                    </Pressable>
                                    {dollarCents.length > 2 && (
                                        <Pressable onPress={() => removeSplit(i)}>
                                            <View className="bg-red-900 border border-red-600 rounded-full px-3 py-1">
                                                <Text className="text-white font-semibold text-sm">✕</Text>
                                            </View>
                                        </Pressable>
                                    )}
                                </View>
                            ))}
                            <Pressable onPress={addSplit} className="w-full bg-lighterBg border-2 border-faintWhite rounded-xl py-3 mt-1">
                                <Text className="text-white font-semibold text-center">+ Add split</Text>
                            </Pressable>
                        </View>
                    )}

                    {/* Confirm */}
                    {valid && (
                        <View className="mt-2 items-center">
                            <Pressable
                                onPress={() => onConfirm(legs)}
                                className="bg-primary rounded-xl px-12 py-4"
                            >
                                <Text className="text-white text-xl font-semibold">Start collecting</Text>
                            </Pressable>
                        </View>
                    )}
                </View>
            </View>
        </View>
    );
}
