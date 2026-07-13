"use client";

import { getRandomColor } from "../utils/misc";

interface ChipProps {
  label: string;
  /** Seed string for deterministic color. Pass null for a neutral gray chip. */
  seed: string | null;
}

export function Chip({ label, seed }: ChipProps) {
  const color = seed ? getRandomColor(seed) : null;
  return (
    <span
      className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${color ? "" : "text-white/40 bg-white/5"}`}
      style={color ? { color, backgroundColor: `${color}1a` } : undefined}
    >
      {label}
    </span>
  );
}
