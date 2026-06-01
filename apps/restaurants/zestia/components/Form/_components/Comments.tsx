import { useDynamicForm } from "../Form"
import FieldLabel from "./FieldLabel"
import { inputClass } from "../constants"

export default function CommentsField() {
    const { values, setValue } = useDynamicForm()

    function sanitizeComment(raw: string): string {
        return raw.replace(/<[^>]*>/g, "").trimStart().slice(0, 255)
    }

    return (
        <div className="flex-1">
            <FieldLabel>Additional notes</FieldLabel>
            <textarea
                value={values.notes}
                maxLength={255}
                onChange={(e) => setValue("notes", sanitizeComment(e.target.value))}
                placeholder="Parking instructions, dietary restrictions, special requests…"
                rows={4}
                className={`${inputClass} resize-none`}
            />
        </div>
    )
}