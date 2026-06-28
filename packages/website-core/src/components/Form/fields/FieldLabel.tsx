// used with a field component to label the field
// has red star to indicate required or not

import { FieldProps } from "../types"
import React from "react"

export default function FieldLabel({
    children,
    required,
    className,
    asteriskClassName,
}: {
    children: React.ReactNode
    required: boolean
    className?: string
    asteriskClassName?: string
}) {
    return (
        <label className={className}>
            {children}
            {required && <span className={asteriskClassName}>*</span>}
        </label>
    )
}