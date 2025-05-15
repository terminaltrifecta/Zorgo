"use client";

import { View, ScrollView } from "react-native";
import { DebugInfoSquare } from "./DebugSquare";

interface DebugInfo {
  id: string;
  title: string;
  content?: string;
  isActive?: boolean;
  isToggleable?: boolean;
  isRefreshable?: boolean;
  color?: "purple" | "blue" | "green" | "red" | "orange" | "gray";
}

interface DebugInfoGridProps {
  debugItems: DebugInfo[];
  columns?: number;
  onToggle?: (id: string) => void;
  onRefresh?: (id: string) => void;
}

export function DebugInfoGrid({
  debugItems,
  columns = 4,
  onToggle,
  onRefresh,
}: DebugInfoGridProps) {
  // Calculate rows based on items and columns
  const rows = Math.ceil(debugItems.length / columns);

  // Create a 2D array of items for easier rendering
  const grid: (DebugInfo | null)[][] = [];

  for (let i = 0; i < rows; i++) {
    grid[i] = [];
    for (let j = 0; j < columns; j++) {
      const index = i * columns + j;
      grid[i][j] = index < debugItems.length ? debugItems[index] : null;
    }
  }

  return (
    <ScrollView className="flex-1">
      <View className="p-2">
        {grid.map((row, rowIndex) => (
          <View key={`row-${rowIndex}`} className="flex-row mb-2">
            {row.map((item, colIndex) => (
              <View
                key={item?.id || `empty-${rowIndex}-${colIndex}`}
                className="flex-1 px-1"
              >
                {item && (
                  <DebugInfoSquare
                    title={item.title}
                    content={item.content}
                    isActive={item.isActive}
                    isToggleable={item.isToggleable}
                    isRefreshable={item.isRefreshable}
                    color={item.color}
                    onToggle={
                      item.isToggleable ? () => onToggle?.(item.id) : undefined
                    }
                    onRefresh={
                      item.isRefreshable
                        ? () => onRefresh?.(item.id)
                        : undefined
                    }
                  />
                )}
              </View>
            ))}

            {/* Fill empty slots to maintain grid structure */}
            {row.length < columns &&
              Array(columns - row.length)
                .fill(null)
                .map((_, index) => (
                  <View
                    key={`filler-${rowIndex}-${index}`}
                    className="flex-1 px-1"
                  />
                ))}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}
