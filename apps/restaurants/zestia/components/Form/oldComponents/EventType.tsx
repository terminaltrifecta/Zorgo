import { useEffect } from "react";
import FieldLabel from "./FieldLabel";
import FieldError from "./FieldError";
import { inputClass } from "../constants";
import { useFormStore } from "@zorgo/universal/store/FormStore";
import { useStore } from "zustand";

export default function EventTypeField({
    availableEventTypes = [
        "Catering option 1",
        "Catering option 2",
        "Other",
    ],
}: {
    availableEventTypes?: string[];
}) {
    const store = useFormStore()
    const value = useStore(store, s => s.values.eventType)
    const setValue = useStore(store, s => s.setValue)
    const clearError = useStore(store, s => s.clearError)
    const fieldError = useStore(store, s => s.fieldErrors.eventType)
    const registerField = useStore(store, s => s.registerField)
    const validateField = useStore(store, s => s.validateField)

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
                value={value}
                onChange={(e) => { setValue("eventType", e.target.value); clearError("eventType") }}
                onBlur={() => validateField("eventType")}
                className={`${inputClass} ${fieldError ? "border-zestia-red-500" : ""}`}
            >
                <option value="">Select an event type</option>
                {availableEventTypes.map((t) => (
                    <option key={t} value={t}>{t}</option>
                ))}
            </select>
        </div>
    )
}

