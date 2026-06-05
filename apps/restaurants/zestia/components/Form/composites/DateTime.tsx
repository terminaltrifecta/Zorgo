// Form/composites/DateTime.tsx
import { FieldLabel, FieldError, TimeField, DateField } from ".."
import type { CompositeProps } from "../interfaces"
import type { TimeConstraints } from "../timeConstraints"

interface DateTimeProps extends CompositeProps {
    constraints?: TimeConstraints
    minimumNoticeHours?: number | null
    dateLabel?: string
    timeLabel?: string
}

export default function DateTime({
    outerClassName,
    className,
    constraints,
    minimumNoticeHours,
    dateLabel = "Event date",
    timeLabel = "Start time",
    showError = true,
    showLabel = true,
    required,
    labelClassName,
    errorClassName,
}: DateTimeProps) {
    return (
        <div className={outerClassName}>
            {showLabel && <FieldLabel required={required} className={labelClassName}>{dateLabel}</FieldLabel>}
            {showError && <FieldError name="date" className={errorClassName} />}
            <DateField className={className} minimumNoticeHours={minimumNoticeHours} />

            {showLabel && <FieldLabel required={required} className={labelClassName}>{timeLabel}</FieldLabel>}
            {showError && <FieldError name="time" className={errorClassName} />}
            <TimeField className={className} constraints={constraints} minimumNoticeHours={minimumNoticeHours} />
        </div>
    )
}