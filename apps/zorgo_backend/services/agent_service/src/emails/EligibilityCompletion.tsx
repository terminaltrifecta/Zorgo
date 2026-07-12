import * as React from "react";

interface Props {
	name: string;
	score: number;
	leadId: string;
	portalUrl: string;
}

export function EligibilityCompletionEmail({ name, score, leadId, portalUrl }: Props) {
	const link = `${portalUrl}/portal/sales/${leadId}`;

	return (
		<html>
			<body style={{ backgroundColor: "#0a0a0a", fontFamily: "system-ui, sans-serif", color: "#ffffff", margin: 0, padding: "40px 20px" }}>
				<div style={{ maxWidth: 480, margin: "0 auto" }}>
					<p style={{ color: "#888", fontSize: 12, marginBottom: 24 }}>Zorgo Sales Intelligence</p>

					<h1 style={{ fontSize: 22, fontWeight: 600, margin: "0 0 8px" }}>
						Research complete
					</h1>
					<p style={{ fontSize: 16, color: "#ccc", margin: "0 0 32px" }}>{name}</p>

					<div style={{ backgroundColor: "#1a1a1a", borderRadius: 12, padding: "24px", marginBottom: 32, textAlign: "center" as const }}>
						<p style={{ fontSize: 14, color: "#888", margin: "0 0 8px" }}>Eligibility Score</p>
						<p style={{ fontSize: 48, fontWeight: 700, margin: 0, color: score >= 70 ? "#22c55e" : score >= 45 ? "#f59e0b" : "#ef4444" }}>
							{score}
						</p>
						<p style={{ fontSize: 12, color: "#666", margin: "4px 0 0" }}>out of 100</p>
					</div>

					<a
						href={link}
						style={{
							display: "block",
							backgroundColor: "#ffffff",
							color: "#000000",
							textDecoration: "none",
							borderRadius: 8,
							padding: "14px 24px",
							textAlign: "center" as const,
							fontWeight: 600,
							fontSize: 14,
							marginBottom: 32,
						}}
					>
						View full report →
					</a>

					<p style={{ fontSize: 12, color: "#555", margin: 0 }}>
						You triggered this research from the Zorgo Sales portal.
					</p>
				</div>
			</body>
		</html>
	);
}
