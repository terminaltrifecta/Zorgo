import { useRef } from "react";

/** Mirrors the paint-select gesture in HexGridMap.tsx, generalized to any list
 * of row ids. Pointerdown only arms the gesture (mode + anchor) — it must NOT
 * toggle immediately, or it double-fires against the native `click` event a
 * plain (non-drag) press+release already produces on the same element. The
 * anchor row is only painted once the pointer actually crosses into a
 * different row, which is the signal that this is a real drag, not a click.
 */
export function useDragSelect<T extends string>(opts: {
	isSelected: (id: T) => boolean;
	onToggle: (id: T, selected: boolean) => void;
}) {
	const { isSelected, onToggle } = opts;
	const modeRef = useRef<"add" | "remove" | null>(null);
	const anchorRef = useRef<T | null>(null);
	const paintedRef = useRef<Set<T>>(new Set());

	const paint = (id: T) => {
		if (!modeRef.current || paintedRef.current.has(id)) return;
		paintedRef.current.add(id);
		onToggle(id, modeRef.current === "add");
	};

	const onRowPointerDown = (id: T) => {
		modeRef.current = isSelected(id) ? "remove" : "add";
		anchorRef.current = id;
		paintedRef.current = new Set();
	};

	const onRowPointerEnter = (id: T) => {
		if (!modeRef.current || id === anchorRef.current) return;
		if (anchorRef.current) paint(anchorRef.current);
		paint(id);
	};

	const endDrag = () => {
		modeRef.current = null;
		anchorRef.current = null;
		paintedRef.current = new Set();
	};

	return { onRowPointerDown, onRowPointerEnter, endDrag };
}
