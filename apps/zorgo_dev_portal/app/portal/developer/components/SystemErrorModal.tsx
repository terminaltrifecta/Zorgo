"use client";

import { Fragment } from "react";
import { formatEstDateTime } from "@/lib/devMetricsUi";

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

	const displayTs = timestamp ? formatEstDateTime(timestamp, true) : "";

	function formatLogTs(ts: string | undefined): string {
		if (!ts) return "";
		const d = new Date(ts);
		return Number.isNaN(d.getTime()) ? ts : formatEstDateTime(ts, true);
	}

	return (
		<div className="flex flex-col gap-4 max-h-[70vh] overflow-hidden text-white">
			{/* Title + metadata */}
			<div className="space-y-2">
				<h3 className="text-base font-semibold">System Error Details</h3>
				{displayTs && (
					<p className="text-sm text-white/70">{displayTs}</p>
				)}
				<div className="flex flex-wrap gap-2">
					{project_id && (
						<span className="inline-flex items-center rounded bg-white/10 px-2 py-0.5 text-xs font-medium text-white/90">
							{project_id}
						</span>
					)}
					{device_id && (
						<span className="inline-flex items-center rounded bg-white/10 px-2 py-0.5 text-xs font-medium text-white/90">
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
					<p className="text-sm font-medium">{message}</p>
				)}
			</div>

			{stackTrace && (
				<div className="space-y-1">
					<h4 className="text-xs font-semibold uppercase tracking-wide text-white/80">
						Stack trace
					</h4>
					<pre
						// eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
						tabIndex={0}
						className="text-xs bg-white/[0.08] rounded-md p-3 overflow-x-auto overflow-y-auto max-h-40 font-mono whitespace-pre-wrap break-words text-white/90 focus:outline-none focus:ring-2 focus:ring-white/20"
					>
						{stackTrace}
					</pre>
				</div>
			)}

			{logHistory.length > 0 && (
				<div className="space-y-1 flex flex-col min-h-0">
					<h4 className="text-xs font-semibold uppercase tracking-wide shrink-0 text-white/80">
						Log history
					</h4>
					<div
						// eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
						tabIndex={0}
						className="overflow-y-auto max-h-32 rounded-md border border-white/15 bg-white/[0.05] p-2 space-y-1 focus:outline-none focus:ring-2 focus:ring-white/20"
					>
						{logHistory.map((entry, i) => (
							<div
								key={i}
								className="text-xs font-mono flex gap-2 flex-wrap"
							>
								{entry.timestamp && (
									<span className="text-white/55 shrink-0">
										{formatLogTs(entry.timestamp)}
									</span>
								)}
								{entry.level && (
									<span
										className={`shrink-0 font-medium ${
											entry.level === "ERROR" || entry.level === "FATAL"
												? "text-destructive"
												: entry.level === "WARN"
													? "text-warning"
													: "text-white"
										}`}
									>
										[{entry.level}]
									</span>
								)}
								<span className="text-white/90 break-all">
									{entry.message ?? ""}
								</span>
							</div>
						))}
					</div>
				</div>
			)}

			{Object.keys(metadata).length > 0 && (
				<div className="space-y-1">
					<h4 className="text-xs font-semibold uppercase tracking-wide text-white/80">
						Metadata
					</h4>
					<dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
						{Object.entries(metadata).map(([key, value]) => (
							<Fragment key={key}>
								<dt className="text-white/65 font-medium">
									{key}
								</dt>
								<dd className="text-white break-all">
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
