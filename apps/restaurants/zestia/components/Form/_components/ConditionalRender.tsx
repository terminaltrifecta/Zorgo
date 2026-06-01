import { useEffect } from "react";
import { DynamicFormFieldName, DynamicFormValues, useDynamicForm } from "../Form";
import { defaultDynamicFormValues } from "../Form";
// Render children only when a form field equals `is`; unregisters hidden field components on hide.
export default function ShowWhenField<K extends DynamicFormFieldName>({
    field,
    is: expected,
    children,
    clearOnHide,
}: {
    field: K;
    is: DynamicFormValues[K];
    children: React.ReactNode;
    clearOnHide?: DynamicFormFieldName[];
}) {
    const { values, setValue, clearError } = useDynamicForm()
    const matches = values[field] === expected

    useEffect(() => {
        if (matches || !clearOnHide?.length) return
        for (const hiddenField of clearOnHide) {
            setValue(hiddenField, defaultDynamicFormValues[hiddenField])
            clearError(hiddenField)
        }
    }, [matches, clearOnHide, setValue, clearError])

    if (!matches) return null
    return <>{children}</>
}

