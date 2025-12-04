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
	background: "#fdf9f4",
	cardBackground: "#fffaf2",
	textPrimary: "#1f140e",
	textSecondary: "#6b5b4d",
	border: "#e3d7c8",
	accent: "#c73b26",
	accentText: "#ffffff",
	modalBackground: "#fff8ee",
	controlBackground: "#fff1e2",
	controlBorder: "#d3c3ae",
};

