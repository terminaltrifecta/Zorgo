import React from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { Lock, LockSlash } from "iconoir-react-native";
import { formatCents } from "./cashHelpers";
import BrandingStore from "@zorgo/universal/store/BrandingStore";

export function DrawerStatusBanner({
    isOpen,
    openedAt,
    defaultStartingCash,
    onOpenDrawer,
    onCloseDrawer,
    onEditDefaultCash,
}: {
    isOpen: boolean;
    openedAt: string | null;
    defaultStartingCash: number;
    onOpenDrawer: () => void;
    onCloseDrawer: () => void;
    onEditDefaultCash: () => void;
}) {
    const primaryColor = BrandingStore((state) => state.branding?.primary_color);
    const primaryText = BrandingStore((state) => state.branding?.primary_text);

    return (
        <View
            className="p-4 rounded-xl gap-3"
            style={{ backgroundColor: isOpen ? "#16532a" : "#3b1f1f" }}
        >
            {/* Status row */}
            <View className="flex-row items-center gap-3">
                <View className={`w-3 h-3 rounded-full ${isOpen ? "bg-green-400" : "bg-red-400"}`} />
                <View className="flex-1">
                    <Text className="text-white font-bold text-lg">
                        {isOpen ? "Drawer is Open" : "Drawer is Closed"}
                    </Text>
                    {isOpen && openedAt && (
                        <Text className="text-white/60 text-sm">
                            Opened at{" "}
                            {new Date(openedAt).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                            })}
                        </Text>
                    )}
                </View>

                {isOpen ? (
                    <TouchableOpacity
                        onPress={onCloseDrawer}
                        className="rounded-xl px-4 py-2 flex-row items-center gap-2"
                        style={{ backgroundColor: "#7f1d1d" }}
                        activeOpacity={0.85}
                    >
                        <LockSlash color="#f87171" width={16} height={16} />
                        <Text className="text-red-300 font-bold">Close Drawer</Text>
                    </TouchableOpacity>
                ) : (
                    <TouchableOpacity
                        onPress={onOpenDrawer}
                        className="rounded-xl px-5 py-3 flex-row items-center gap-2"
                        style={{ backgroundColor: primaryColor }}
                        activeOpacity={0.85}
                    >
                        <Lock color={primaryText} width={18} height={18} />
                        <Text style={{ color: primaryText }} className="font-bold">
                            Open Drawer
                        </Text>
                    </TouchableOpacity>
                )}
            </View>

            {/* Default starting cash row (shown when closed) */}
            {!isOpen && (
                <View className="flex-row items-center justify-between pt-1 border-t border-white/10">
                    <Text className="text-white/50 text-sm">Default Starting Cash</Text>
                    <TouchableOpacity onPress={onEditDefaultCash} className="flex-row items-center gap-2">
                        <Text className="text-white/80 text-sm font-medium">
                            {formatCents(defaultStartingCash)}
                        </Text>
                        <Text style={{ color: primaryColor }} className="text-sm font-semibold">
                            Edit
                        </Text>
                    </TouchableOpacity>
                </View>
            )}
        </View>
    );
}
