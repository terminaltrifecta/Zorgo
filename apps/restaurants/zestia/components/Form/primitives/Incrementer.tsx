import { PrimitiveProps } from "../interfaces"

// primitives/Incrementer.tsx


export default function Incrementer({
    value = 0,
    onChange,
    min,
    max,
    step = 1,
    disabled,
    className,
    hasError,
}: PrimitiveProps
) {
    const dec = () => { if (min === undefined || Number(value) - Number(step) >= Number(min)) onChange?.(Number(value) - Number(step)) }
    const inc = () => { if (max === undefined || Number(value) + Number(step) <= Number(max)) onChange?.(Number(value) + Number(step)) }

    return (
        <div className={className} data-error={hasError || undefined}>
            <button type="button" onClick={dec} disabled={disabled || value === min}>-</button>
            <span>{Number(value)}</span>
            <button type="button" onClick={inc} disabled={disabled || value === max}>+</button>
        </div>
    )
}   