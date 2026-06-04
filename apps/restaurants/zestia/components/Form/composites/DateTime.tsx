import DateField from "../fields/DateField"
import TimeField from "../fields/TimeField"
import type { TimeConstraints } from "../timeConstraints"
import FieldError from "../components/FieldError"
import { FieldLabel } from ".."
import ConditionalRenderer from "./ConditionalRenderer"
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
    showError = true,
    showLabel = true,
}: {
    outerClassName?: string
    dateClassName?: string
    timeClassName?: string
    constraints?: TimeConstraints
    minimumNoticeHours?: number | null
    dateLabel?: string
    timeLabel?: string
    showError?: boolean
    showLabel?: boolean
}) {
    return (
        <div className={outerClassName}>

            <ConditionalRenderer when={v => showLabel}>
                <FieldLabel required>{dateLabel}</FieldLabel>
            </ConditionalRenderer>

            <ConditionalRenderer when={v => showError}>
                <FieldError name="date" />
            </ConditionalRenderer>

            <DateField
                className={dateClassName}
                minimumNoticeHours={minimumNoticeHours}
            />

            <ConditionalRenderer when={v => showLabel}>
                <FieldLabel required>{timeLabel}</FieldLabel>
            </ConditionalRenderer>

            <ConditionalRenderer when={v => showError}>
                <FieldError name="time" />
            </ConditionalRenderer>

            <TimeField
                className={timeClassName}
                constraints={constraints}
                minimumNoticeHours={minimumNoticeHours}
            />
        </div>
    )
}

