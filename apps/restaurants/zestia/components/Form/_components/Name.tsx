import { useEffect } from "react";
import FieldLabel from "./FieldLabel";
import FieldError from "./FieldError";
import { inputClass } from "../constants";
import { useFormStore } from "@zorgo/universal/store/FormStore";
import { useStore } from "zustand";


function sanitizeName(raw: string): string {
    return raw.replace(/<[^>]*>/g, "").trimStart().slice(0, 255)
}


export default function NameFields() {

    const store = useFormStore()
    const firstName = useStore(store, s => s.values.firstName)
    const lastName = useStore(store, s => s.values.lastName)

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
                    value={firstName}
                    maxLength={255}
                    onChange={(e) => { store.setState(s => { s.values.firstName = sanitizeName(e.target.value) }) }}
                    onBlur={() => store.getState().validateField("firstName")}
                    placeholder="Yiannis"
                    className={`${inputClass} ${store.getState().fieldErrors.firstName ? "border-zestia-red-500" : ""}`}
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
                    value={lastName}
                    maxLength={255}
                    onChange={(e) => { store.setState(s => { s.values.lastName = sanitizeName(e.target.value) }) }}
                    onBlur={() => store.getState().validateField("lastName")}
                    placeholder="Papadopoulos"
                    className={`${inputClass} ${store.getState().fieldErrors.lastName ? "border-zestia-red-500" : ""}`}
                />
            </div>
        </div>
    )
}

