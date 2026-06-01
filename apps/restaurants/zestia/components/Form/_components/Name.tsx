import { useEffect } from "react";
import { useDynamicForm } from "../Form";
import FieldLabel from "./FieldLabel";
import FieldError from "./FieldError";
import { inputClass } from "../constants";

export default function NameFields() {
    const { values, setValue, clearError, fieldErrors, registerField, validateField } = useDynamicForm()

    useEffect(() => {
        const unregisterFirstName = registerField({ name: "firstName", required: true })
        const unregisterLastName = registerField({ name: "lastName", required: true })

        return () => {
            unregisterFirstName()
            unregisterLastName()
        }
    }, [registerField])

    function sanitizeName(raw: string): string {
        return raw.replace(/<[^>]*>/g, "").trimStart().slice(0, 255)
    }

    return (
        <div className="flex flex-col md:flex-row gap-4 w-full">
            <div className="flex-1">
                <FieldLabel required>First name</FieldLabel>
                <FieldError name="firstName" />
                <input
                    type="text"
                    name="firstName"
                    autoComplete="given-name"
                    autoCapitalize="words"
                    value={values.firstName}
                    maxLength={255}
                    onChange={(e) => { setValue("firstName", sanitizeName(e.target.value)); clearError("firstName") }}
                    onBlur={() => validateField("firstName")}
                    placeholder="Yiannis"
                    className={`${inputClass} ${fieldErrors.firstName ? "border-zestia-red-500" : ""}`}
                />
            </div>
            <div className="flex-1">
                <FieldLabel required>Last name</FieldLabel>
                <FieldError name="lastName" />
                <input
                    type="text"
                    name="lastName"
                    autoComplete="family-name"
                    autoCapitalize="words"
                    value={values.lastName}
                    maxLength={255}
                    onChange={(e) => { setValue("lastName", sanitizeName(e.target.value)); clearError("lastName") }}
                    onBlur={() => validateField("lastName")}
                    placeholder="Papadopoulos"
                    className={`${inputClass} ${fieldErrors.lastName ? "border-zestia-red-500" : ""}`}
                />
            </div>
        </div>
    )
}

