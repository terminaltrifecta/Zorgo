"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AuthStore } from "@zorgo/universal";
import { cn } from "@/lib/utils";

type Props = {
    className?: string;
};

export default function GetStartedButton({ className }: Props) {
    const router = useRouter();

    const user = AuthStore((s) => s.user);
    const isInitialized = AuthStore((s) => s.isInitialized);
    const loading = AuthStore((s) => s.loading);
    const signInWithGoogle = AuthStore((s) => s.signInWithGoogle);

    const disabled = !isInitialized || loading;

    return (
        <button
            type="button"
            disabled={disabled}
            onClick={() => {
                if (disabled) return;
                if (!user) {
                    signInWithGoogle();
                    return;
                }
                router.push("/franchises");
            }}
            className={cn(
                "bg-white w-full text-md text-primaryBg font-semibold px-8 py-3 rounded-full hover:opacity-80 hover:translate-y-[-2px] transition-all duration-200 md:text-xl md:w-fit",
                disabled &&
                    "cursor-not-allowed opacity-60 hover:opacity-60 hover:translate-y-0",
                className,
            )}
        >
            {disabled ? "Loading..." : "Get started"}
        </button>
    );
}

