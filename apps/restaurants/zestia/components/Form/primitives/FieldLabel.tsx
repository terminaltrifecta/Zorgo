// used with a field component to label the field
// has red star to indicate required or not

import { PrimitiveProps } from "../interfaces"

export interface FieldLabelProps extends PrimitiveProps {
    text: string
    required?: boolean
}

export default function FieldLabel({ text, required, className }: FieldLabelProps) {
    return (
        <label className={className}>
            {text}
            {required && <span className="text-zestia-red-500 ml-1">*</span>}
        </label>
    )
}