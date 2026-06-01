import { useEffect } from "react";
import { useDynamicForm } from "../Form";
import FieldLabel from "./FieldLabel";
import FieldError from "./FieldError";
import { inputClass } from "../constants";

export default function EventTypeField({
    availableEventTypes = [
        "Catering option 1",
        "Catering option 2",
        "Other",
    ],
}: {
    availableEventTypes?: string[];
}) {
    const { values, setValue, clearError, fieldErrors, registerField, validateField } = useDynamicForm()

    useEffect(() => {
        return registerField({
            name: "eventType",
            required: true,
            validate: (value) => value ? null : "Please select an event type.",
        })
    }, [registerField])

    return (
        <div className="flex-1">
            <FieldLabel required>Event type</FieldLabel>
            <FieldError name="eventType" />
            <select
                value={values.eventType}
                onChange={(e) => { setValue("eventType", e.target.value); clearError("eventType") }}
                onBlur={() => validateField("eventType")}
                className={`${inputClass} ${fieldErrors.eventType ? "border-zestia-red-500" : ""}`}
            >
                <option value="">Select an event type</option>
                {availableEventTypes.map((t) => (
                    <option key={t} value={t}>{t}</option>
                ))}
            </select>
        </div>
    )
}

