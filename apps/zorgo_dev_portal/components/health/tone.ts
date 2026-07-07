import type { HealthStatus, CheckSeverity } from "@zorgo";

// Project health vocabulary onto the portal's semantic design tokens.
// Literal class strings (Tailwind can't resolve `text-${tone}` statically).

export const statusTone = (s: HealthStatus): string =>
	({
		healthy:   "text-success bg-success/10",
		degraded:  "text-warning bg-warning/10",
		unhealthy: "text-destructive bg-destructive/10",
		offline:   "text-muted-foreground bg-muted/10",
	})[s];

export const severityTone = (s: CheckSeverity): string =>
	({
		critical: "text-destructive bg-destructive/10",
		warning:  "text-warning bg-warning/10",
		info:     "text-muted-foreground bg-muted/10",
	})[s];
