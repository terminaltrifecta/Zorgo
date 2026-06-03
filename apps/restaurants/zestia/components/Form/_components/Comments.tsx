import FieldLabel from "./FieldLabel"
import { inputClass } from "../constants"
import { useFormStore } from "@zorgo/universal/store/FormStore"
import { useStore } from "zustand"
export default function CommentsField() {

    const store = useFormStore()
    const value = useStore(store, s => s.values.notes)
    const setValue = useStore(store, s => s.setValue)

    function sanitizeComment(raw: string): string {
        return raw.replace(/<[^>]*>/g, "").trimStart().slice(0, 255)
    }

    return (
        <div className="flex-1">
            <FieldLabel>Additional notes</FieldLabel>
            <textarea
                value={value}
                maxLength={255}
                onChange={(e) => setValue("notes", sanitizeComment(e.target.value))}
                placeholder="Parking instructions, dietary restrictions, special requests…"
                rows={4}
                className={`${inputClass} resize-none`}
            />
        </div>
    )
}