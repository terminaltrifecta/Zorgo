"use client";

import { Fragment } from "react";

interface LogEntry {
	level?: string;
	message?: string;
	timestamp?: string;
}

interface SystemErrorModalProps {
	properties?: {
		metadata?: Record<string, unknown>;
		content?: {
			message?: string;
			stack_trace?: string | null;
			log_history?: LogEntry[];
			critical?: boolean;
		};
	};
	timestamp?: string;
	project_id?: string;
	device_id?: string;
	message?: string;
	critical?: string;
}

export function SystemErrorModal({
	properties = {},
	timestamp = "",
	project_id = "",
	device_id = "",
	message: messageProp = "",
	critical: criticalProp = "",
}: SystemErrorModalProps) {
	const content = properties?.content ?? {};
	const metadata = properties?.metadata ?? {};
	const message = content.message ?? messageProp;
	const stackTrace = content.stack_trace ?? null;
	const logHistory = Array.isArray(content.log_history) ? content.log_history : [];
	const critical = content.critical ?? criticalProp === "Yes";

	const displayTs = timestamp
		? new Date(timestamp).toLocaleString("en-US", {
				month: "long",
				day: "numeric",
				year: "numeric",
				hour: "numeric",
				minute: "2-digit",
				second: "2-digit",
				timeZone: "UTC",
			}) + " UTC"
		: "";

	return (
		<div className="flex flex-col gap-4 max-h-[70vh] overflow-hidden">
			{/* Title + metadata */}
			<div className="space-y-2">
				<h3 className="text-base font-semibold text-foreground">
					System Error Details
				</h3>
				{displayTs && (
					<p className="text-sm text-muted-foreground">{displayTs}</p>
				)}
				<div className="flex flex-wrap gap-2">
					{project_id && (
						<span className="inline-flex items-center rounded bg-muted px-2 py-0.5 text-xs font-medium text-foreground">
							{project_id}
						</span>
					)}
					{device_id && (
						<span className="inline-flex items-center rounded bg-muted px-2 py-0.5 text-xs font-medium text-foreground">
							Device: {device_id}
						</span>
					)}
					{critical && (
						<span className="inline-flex items-center rounded bg-destructive/10 text-destructive px-2 py-0.5 text-xs font-medium">
							Critical
						</span>
					)}
				</div>
				{message && (
					<p className="text-sm font-medium text-foreground">{message}</p>
				)}
			</div>

			{stackTrace && (
				<div className="space-y-1">
					<h4 className="text-xs font-semibold text-foreground uppercase tracking-wide">
						Stack trace
					</h4>
					<pre
						// eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
						tabIndex={0}
						className="text-xs bg-muted rounded-md p-3 overflow-x-auto overflow-y-auto max-h-40 font-mono whitespace-pre-wrap break-words focus:outline-none focus:ring-2 focus:ring-primary/30"
					>
						{stackTrace}
					</pre>
				</div>
			)}

			{logHistory.length > 0 && (
				<div className="space-y-1 flex flex-col min-h-0">
					<h4 className="text-xs font-semibold text-foreground uppercase tracking-wide shrink-0">
						Log history
					</h4>
					<div
						// eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
						tabIndex={0}
						className="overflow-y-auto max-h-32 rounded-md border border-border bg-muted/30 p-2 space-y-1 focus:outline-none focus:ring-2 focus:ring-primary/30"
					>
						{logHistory.map((entry, i) => (
							<div
								key={i}
								className="text-xs font-mono flex gap-2 flex-wrap"
							>
								{entry.timestamp && (
									<span className="text-muted-foreground shrink-0">
										{entry.timestamp}
									</span>
								)}
								{entry.level && (
									<span
										className={`shrink-0 font-medium ${
											entry.level === "ERROR" || entry.level === "FATAL"
												? "text-destructive"
												: entry.level === "WARN"
													? "text-warning"
													: "text-foreground"
										}`}
									>
										[{entry.level}]
									</span>
								)}
								<span className="text-foreground break-all">
									{entry.message ?? ""}
								</span>
							</div>
						))}
					</div>
				</div>
			)}

			{Object.keys(metadata).length > 0 && (
				<div className="space-y-1">
					<h4 className="text-xs font-semibold text-foreground uppercase tracking-wide">
						Metadata
					</h4>
					<dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
						{Object.entries(metadata).map(([key, value]) => (
							<Fragment key={key}>
								<dt className="text-muted-foreground font-medium">
									{key}
								</dt>
								<dd className="text-foreground break-all">
									{value !== null && value !== undefined
										? String(value)
										: "—"}
								</dd>
							</Fragment>
						))}
					</dl>
				</div>
			)}
		</div>
	);
}
