"use client";

import * as React from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { twMerge } from "tailwind-merge";

type GsapFadeInProps = React.PropsWithChildren<{
    className?: string;
    delay?: number; // seconds
    duration?: number; // seconds
    y?: number;
    once?: boolean;
    start?: string;
}>;

function prefersReducedMotion() {
    if (typeof window === "undefined") return false;
    return (
        window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ??
        false
    );
}

export function GsapFadeIn({
    children,
    className,
    delay = 0,
    duration = 0.7,
    y = 16,
    once = false,
    start = "top 85%",
}: GsapFadeInProps) {
    const ref = React.useRef<HTMLDivElement | null>(null);

    React.useLayoutEffect(() => {
        const el = ref.current;
        if (!el) return;

        if (prefersReducedMotion()) {
            gsap.set(el, { autoAlpha: 1, y: 0, clearProps: "transform" });
            return;
        }

        gsap.registerPlugin(ScrollTrigger);

        const ctx = gsap.context(() => {
            gsap.set(el, { autoAlpha: 0, y });

            gsap.to(el, {
                autoAlpha: 1,
                y: 0,
                duration,
                delay,
                ease: "power2.out",
                clearProps: "transform",
                scrollTrigger: {
                    trigger: el,
                    start,
                    once,
                    toggleActions: once
                        ? "play none none none"
                        : "play none none reverse",
                },
            });
        }, el);

        return () => ctx.revert();
    }, [delay, duration, once, start, y]);

    return (
        <div ref={ref} className={twMerge(className)}>
            {children}
        </div>
    );
}
