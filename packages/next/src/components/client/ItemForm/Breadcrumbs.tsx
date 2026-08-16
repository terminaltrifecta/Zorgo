"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";

function cn(...parts: Array<string | undefined>) {
    return parts.filter(Boolean).join(" ");
}

export interface BreadcrumbItem {
    label: string;
    /** Omit (or leave undefined) to render the crumb as plain, non-clickable text. */
    href?: string;
}

/** Per-slot Tailwind classes for the breadcrumb trail. */
export type BreadcrumbsItemClasses = Partial<{
    baseContainer: string;
    crumbLink: string;
    crumbText: string;
    separator: string;
}>;

/**
 * Structural / theme defaults. Merged with `itemClasses` via
 * {@link mergeBreadcrumbsItemClasses}.
 */
export const BREADCRUMBS_DEFAULT_ITEM_CLASSES: Required<BreadcrumbsItemClasses> =
    {
        baseContainer: "flex flex-row items-center gap-2 text-sm opacity-75",
        crumbLink: "hover:opacity-75 transition-all duration-300 underline-offset-2 hover:underline",
        crumbText: "font-semibold",
        separator: "h-4 w-4 opacity-50",
    };

export function mergeBreadcrumbsItemClasses(
    overrides?: BreadcrumbsItemClasses,
) {
    const d = BREADCRUMBS_DEFAULT_ITEM_CLASSES;
    return {
        baseContainer: cn(d.baseContainer, overrides?.baseContainer),
        crumbLink: cn(d.crumbLink, overrides?.crumbLink),
        crumbText: cn(d.crumbText, overrides?.crumbText),
        separator: cn(d.separator, overrides?.separator),
    };
}

/** Minimal, presentational breadcrumb trail (e.g. Menu -> Category -> Item). */
export function Breadcrumbs({
    items,
    itemClasses,
}: {
    items: BreadcrumbItem[];
    itemClasses?: BreadcrumbsItemClasses;
}) {
    const slots = mergeBreadcrumbsItemClasses(itemClasses);

    return (
        <nav aria-label="Breadcrumb" className={slots.baseContainer}>
            {items.map((item, index) => (
                <span key={`${item.label}-${index}`} className="flex flex-row items-center gap-2">
                    {index > 0 && <ChevronRight className={slots.separator} />}
                    {item.href ? (
                        <Link href={item.href} className={slots.crumbLink}>
                            {item.label}
                        </Link>
                    ) : (
                        <span className={slots.crumbText}>{item.label}</span>
                    )}
                </span>
            ))}
        </nav>
    );
}
