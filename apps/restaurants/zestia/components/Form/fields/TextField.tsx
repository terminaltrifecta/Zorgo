import { FieldError, FieldLabel, useField, useRegisterField } from "..";
import { FieldProps } from "../interfaces";


export default function TextField({
    fieldId,
    label,
    placeholder,
    initialValue = "",
    required,
    showLabel,
    showError,
    autoCompleteType,
    fieldClassName = "flex-1",
    containerClassName = "flex flex-col",
    fieldLabelClassName: labelClassName = "flex-1",
    fieldErrorClassName: errorClassName = "flex-1",
    fieldAsteriskClassName: asteriskClassName = "text-red-500",
    requiredText = "Required",
    disabled = false,
}: FieldProps<string>) {


    useRegisterField<string>({
        name: fieldId,
        required,
        validate: v => v.trim().length > 0 ? null : requiredText,
        initialValue: initialValue,
    })

    const { value, setValue, error, clearError, validate } = useField<string>(fieldId)

    return (
        <div className={containerClassName}>
            {showLabel && (
                <FieldLabel
                    required={required}
                    className={labelClassName}
                    asteriskClassName={asteriskClassName}
                >
                    {label}
                </FieldLabel>
            )}
            <input
                type="text"
                name={fieldId}
                autoComplete={autoCompleteType}
                placeholder={placeholder}
                value={value ?? ""}
                onChange={e => { setValue(e.target.value); clearError() }}
                onBlur={validate}
                data-error={!!error || undefined}
                className={fieldClassName}
                disabled={disabled}
                defaultValue={initialValue}
            />
            {showError &&
                <FieldError
                    name={fieldId}
                    className={errorClassName}
                />}
        </div>
    )
}