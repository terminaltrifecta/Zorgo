export interface MenuTheme {
	background?: string;
	cardBackground?: string;
	textPrimary?: string;
	textSecondary?: string;
	border?: string;
	accent?: string;
	accentText?: string;
	modalBackground?: string;
	controlBackground?: string;
	controlBorder?: string;
}

export const DEFAULT_THEME: Required<MenuTheme> = {
	background: "#f8fafc",
	cardBackground: "#ffffff",
	textPrimary: "#0f172a",
	textSecondary: "#64748b",
	border: "#e2e8f0",
	accent: "#475569",
	accentText: "#ffffff",
	modalBackground: "#f1f5f9",
	controlBackground: "#f8fafc",
	controlBorder: "#cbd5e1",
};

