import React, { useEffect, useMemo, useState } from "react";
import { ScrollView, Text, TouchableOpacity, View, Switch } from "react-native";


interface ChipToggleProps {
  label: string;
  active: boolean;
  onPress: () => void;
}

function ChipToggle({ label, active, onPress }: ChipToggleProps) {
  return (
    <TouchableOpacity
      onPress={onPress}
      className="rounded-full border px-4 py-2"
      style={{
        borderColor: active ? "white" : "rgba(255,255,255,0.2)",
        backgroundColor: active ? "rgba(255,255,255,0.14)" : "transparent",
      }}
    >
      <Text
        className={`text-sm font-semibold ${active ? "text-white" : "text-white/60"}`}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

interface SectionHeaderProps {
  title: string;
  subtitle?: string;
}

function SectionHeader({ title, subtitle }: SectionHeaderProps) {
  return (
    <View className="flex flex-col gap-1">
      <Text className="text-white text-xl font-bold">{title}</Text>
      {subtitle ? (
        <Text className="text-white/55 text-sm">{subtitle}</Text>
      ) : null}
    </View>
  );
}



const PrinterSettingsPage = () => {




  return (
    <View>

      <ScrollView>
        <View>
          <Text>Connected Printers</Text>

        </View>
      </ScrollView>
    </View>
  )

}
export default PrinterSettingsPage
