import FieldLabel from "./FieldLabel"
import { inputClass } from "../constants"
import { useFormStore } from "@zorgo/universal/store/FormStore"

export default function CommentsField() {

    const store = useFormStore()
    const value = store.getState().values.notes

    function sanitizeComment(raw: string): string {
        return raw.replace(/<[^>]*>/g, "").trimStart().slice(0, 255)
    }

    return (
        <div className="flex-1">
            <FieldLabel>Additional notes</FieldLabel>
            <textarea
                value={value}
                maxLength={255}
                onChange={(e) => store.setState(s => { s.values.notes = sanitizeComment(e.target.value) })}
                placeholder="Parking instructions, dietary restrictions, special requests…"
                rows={4}
                className={`${inputClass} resize-none`}
            />
        </div>
    )
}