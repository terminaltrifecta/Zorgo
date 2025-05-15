"use client";

import * as React from "react";

interface ToggleProps {
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
  className?: string;
}

export function Toggle({
  value,
  onValueChange,
  disabled = false,
  className,
}: ToggleProps) {
  const handleClick = () => {
    if (!disabled) {
      onValueChange(!value);
    }
  };

  return (
    <button
      type="button"
      role="switch"
      aria-checked={value}
      data-state={value ? "checked" : "unchecked"}
      disabled={disabled}
      onClick={handleClick}
      className={`transnition relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors ${
        disabled
          ? "cursor-not-allowed opacity-50"
          : value
            ? "bg-purple-500"
            : "bg-slate-700 dark:bg-slate-800"
      } ${className}`}
    >
      <span
        className={`absolute top-1/2 block h-4 w-4 -translate-y-1/2 rounded-full bg-white shadow-lg transition-transform ${
          value ? "left-6" : "left-1"
        }`}
      />
    </button>
  );
}
