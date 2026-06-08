import { useEffect } from "react";

interface EditorShortcutsOptions {
	onDelete?: () => void;
	onEscape?: () => void;
	onUndo?: () => void;
	onRedo?: () => void;
}

export function useEditorShortcuts({ onDelete, onEscape, onUndo, onRedo }: EditorShortcutsOptions) {
	useEffect(() => {
		const onKeyDown = (e: KeyboardEvent) => {
			if (document.activeElement?.tagName === "INPUT") return;
			if (e.key === "Delete" || e.key === "Backspace") onDelete?.();
			if (e.key === "Escape") onEscape?.();
			if ((e.metaKey || e.ctrlKey) && e.key === "z") {
				e.preventDefault();
				if (e.shiftKey) onRedo?.();
				else onUndo?.();
			}
			if ((e.metaKey || e.ctrlKey) && e.key === "y") {
				e.preventDefault();
				onRedo?.();
			}
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [onDelete, onEscape, onUndo, onRedo]);
}
