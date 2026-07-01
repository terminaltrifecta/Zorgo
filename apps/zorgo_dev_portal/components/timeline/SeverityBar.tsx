import type { Severity } from "@/lib/events";

const BAR: Record<Severity, string> = {
    debug: "bg-sev-debug",
    info: "bg-sev-info",
    warn: "bg-sev-warn",
    error: "bg-sev-error",
};

/** 2px left bar + 6px dot. Semantic, never decorative. */
export function SeverityBar({ severity }: { severity: Severity }) {
    return (
        <div className="relative flex h-full w-3 items-center justify-center">
            <div className={`absolute inset-y-0 left-0 w-1 ${BAR[severity]}`} />
            <div className={`h-2 w-2 rounded-full ${BAR[severity]}`} />
        </div>
    );
}

export const SEVERITY_BG: Record<Severity, string> = BAR;
