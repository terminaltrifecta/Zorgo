// for incrementing and decrementing a number

import { FieldLabel } from "..";

export default function IncrementField({
    name,
    label = "Quantity",
    initalVal = 0,
    showLabel = true,
    showError = true,
    showIncrement = true,
    showDecrement = true,
}) {
    return (
        <div>
            <FieldLabel required>{label}</FieldLabel>
        </div>
    )
}