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

let hasBoundGlobalRefresh = false;
function bindGlobalScrollTriggerRefresh() {
    if (typeof window === "undefined") return;
    if (hasBoundGlobalRefresh) return;
    hasBoundGlobalRefresh = true;

    const refresh = () => ScrollTrigger.refresh();

    window.addEventListener("load", refresh, { once: true });
    window.addEventListener("resize", refresh);
    window.addEventListener("orientationchange", refresh);

    document.addEventListener("visibilitychange", () => {
        if (!document.hidden) refresh();
    });

    // Font loading can shift layout after triggers are created.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const fontsReady: Promise<unknown> | undefined = (document as any).fonts?.ready;
    if (fontsReady) {
        fontsReady.then(refresh).catch(() => {});
    }
}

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
    start = "top 92%",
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
        bindGlobalScrollTriggerRefresh();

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
                    invalidateOnRefresh: true,
                    toggleActions: once
                        ? "play none none none"
                        : "play none none reverse",
                },
            });
        }, el);

        // If images above load after mount, ScrollTrigger's cached start positions can drift.
        const raf = window.requestAnimationFrame(() => ScrollTrigger.refresh());
        const t1 = window.setTimeout(() => ScrollTrigger.refresh(), 250);
        const t2 = window.setTimeout(() => ScrollTrigger.refresh(), 1000);

        return () => {
            window.cancelAnimationFrame(raf);
            window.clearTimeout(t1);
            window.clearTimeout(t2);
            ctx.revert();
        };
    }, [delay, duration, once, start, y]);

    return (
        <div ref={ref} className={twMerge(className)}>
            {children}
        </div>
    );
}
