// This is used for shared props across multiple components that can not
// share the same code. For example, a modal component that can be used in
// the POS, Kiosk, and Site.

export type ConfirmationDismissMode = "back" | "close";

export interface ConfirmationModalProps {
	header: string;
	subtitle?: string;
	description?: string;
	callout?: string;
	buttonLayout?: "row" | "column";

	confirm: {
		variant?: "default" | "destructive";
		handle?: () => void | Promise<void>;
		text?: string;
		dismissMode?: ConfirmationDismissMode;
	};

	reject: {
		handle?: () => void | Promise<void>;
		text?: string;
		dismissMode?: ConfirmationDismissMode;
	};
}
