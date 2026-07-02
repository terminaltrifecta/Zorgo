import React from "react"

export default function Header({
    className,
    title,
    titleClassName,
    subtitle,
    subtitleClassName,
}: {
    className?: string;
    title: string;
    titleClassName?: string;
    subtitle?: string;
    subtitleClassName?: string;
}) {
    return (
        <div className={className}>
            <h1 className={titleClassName}>
                {title}
            </h1>
            <p className={subtitleClassName}>
                {subtitle}
            </p>
        </div>
    )
}