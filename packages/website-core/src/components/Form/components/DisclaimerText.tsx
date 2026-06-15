// Form/components/DisclaimerText.tsx
import React from "react"

export default function DisclaimerText({
    children,
    className,
}: {
    children: React.ReactNode
    className?: string
}) {
    return <p className={className}>{children}</p>
}
