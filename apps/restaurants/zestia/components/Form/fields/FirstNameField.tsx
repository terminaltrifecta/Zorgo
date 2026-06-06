import { FieldError, FieldLabel, useField, useRegisterField } from "..";
import { FieldProps } from "../interfaces";
export default function FirstNameField({
    required = true,
    showLabel = true,
    showError = true,
    fieldClassName: className,
    containerClassName: outerClassName,
    fieldLabelClassName: labelClassName,
    fieldErrorClassName: errorClassName,
}: FieldProps<string>) {
    useRegisterField<string>({
        name: "firstName",
        required,
        validate: v => v.trim().length > 0 ? null : "First name is required.",
        defaultValue: "",
    })

    const { value, setValue, error, clearError, validate } = useField<string>("firstName")

    return (
        <div className={outerClassName}>
            {showLabel && (
                <FieldLabel
                    required={required}
                    className={labelClassName}
                    asteriskClassName={"text-red-500"}
                >
                    First name
                </FieldLabel>
            )}
            <input
                type="text"
                name="firstName"
                autoComplete="given-name"
                placeholder="First name"
                value={value ?? ""}
                onChange={e => { setValue(e.target.value); clearError() }}
                onBlur={validate}
                data-error={!!error || undefined}
                className={className}
            />
            {showError && <FieldError name="firstName" className={errorClassName} />}
        </div>
    )
}