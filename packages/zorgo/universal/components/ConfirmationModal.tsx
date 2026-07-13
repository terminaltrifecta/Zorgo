"use client";

import React, { useState } from "react";
import { Button } from "@headlessui/react";
import { twMerge } from "tailwind-merge";
import { useModalStore } from "../store/ModalStore";
import type { ConfirmationDismissMode, ConfirmationModalProps } from "../types/props";

export default function ConfirmationModal({
  header,
  subtitle,
  description,
  callout,
  buttonLayout = "row",
  confirm,
  reject,
}: ConfirmationModalProps) {
  const goBack = useModalStore((state) => state.goBack);
  const close = useModalStore((state) => state.close);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirmText = confirm.text ?? "Confirm";
  const rejectText = reject.text ?? "Cancel";
  const isRow = buttonLayout === "row";
  const isDestructive = (confirm.variant ?? "default") === "destructive";

  const dismiss = (mode: ConfirmationDismissMode = "back") => {
    mode === "close" ? close() : goBack();
  };

  const handleReject = async () => {
    if (loading) return;
    setLoading(true);
    try {
      await reject.handle?.();
      dismiss(reject.dismissMode);
    } catch (err) {
      console.error("Confirmation reject action failed:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = async () => {
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      await confirm.handle?.();
      dismiss(confirm.dismissMode);
    } catch (err) {
      console.error("Confirmation action failed:", err);
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <h2 className="text-xl font-bold text-white sm:text-2xl">{header}</h2>
        {subtitle ? (
          <p className="text-base font-medium text-white/80">{subtitle}</p>
        ) : null}
        {description ? (
          <p className="text-sm leading-5 text-white/60">{description}</p>
        ) : null}
      </div>

      {callout ? (
        <div className="self-start rounded-lg border border-white/20 bg-white/10 px-4 py-2">
          <span className="text-base font-semibold text-white">{callout}</span>
        </div>
      ) : null}

      {error ? (
        <p className="text-sm text-red-300" role="alert">
          {error}
        </p>
      ) : null}

      <div className={twMerge("flex", isRow ? "flex-row gap-3" : "flex-col gap-2")}>
        <div className={twMerge(isRow && "flex-1", !isRow && "order-2")}>
          <Button
            className={twMerge(
              "w-full rounded-xl border-2 border-white/15 text-center font-semibold transition-colors",
              isRow ? "py-4 text-base text-white/70" : "py-3 text-sm text-white/60",
              loading && "opacity-50 cursor-not-allowed",
            )}
            onClick={handleReject}
            disabled={loading}
          >
            {rejectText}
          </Button>
        </div>
        <div className={twMerge(isRow && "flex-1", !isRow && "order-1")}>
          <Button
            className={twMerge(
              "w-full rounded-xl py-4 text-center text-base font-semibold transition-opacity",
              isDestructive
                ? "bg-red-500 text-white hover:bg-red-600"
                : "bg-white text-neutral-900 hover:opacity-90",
              loading && "opacity-50 cursor-not-allowed hover:opacity-50",
            )}
            onClick={handleConfirm}
            disabled={loading}
          >
            {loading ? "Processing..." : confirmText}
          </Button>
        </div>
      </div>
    </div>
  );
}
