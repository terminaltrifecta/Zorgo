import DateField from "../fields/DateField"
import TimeField from "../fields/TimeField"
import type { TimeConstraints } from "../timeConstraints"
import FieldLabel from "../_components/FieldLabel"
import FieldError from "../components/FieldError"

/*
 allows the user to input a datetime combo where
 the time constraints are determined by
 time constraints for that day
*/
export default function DateTime({
    outerClassName,
    dateClassName,
    timeClassName,
    constraints,
    minimumNoticeHours,
    dateLabel = "Event date",
    timeLabel = "Start time",
}: {
    outerClassName?: string
    dateClassName?: string
    timeClassName?: string
    constraints?: TimeConstraints
    minimumNoticeHours?: number | null
    dateLabel?: string
    timeLabel?: string
}) {
    return (
        <div className={outerClassName}>
            <FieldLabel required>{dateLabel}</FieldLabel>
            <FieldError name="date" />
            <DateField
                className={dateClassName}
                minimumNoticeHours={minimumNoticeHours}
            />
            <FieldLabel required>{timeLabel}</FieldLabel>
            <FieldError name="time" />
            <TimeField
                className={timeClassName}
                constraints={constraints}
                minimumNoticeHours={minimumNoticeHours}
            />
        </div>
    )
}

export type { TimeConstraints }
