import { useCallback, useEffect, useRef, useState } from "react";
import React from "react";

interface UseCanvasGesturesOptions {
	zoom: number;
	onZoomChange: (zoom: number) => void;
	minZoom?: number;
	maxZoom?: number;
	// When provided, the hook attaches its wheel listener to this element and
	// returns it as outerRef. Callers that need DOM access (e.g. for
	// getBoundingClientRect) pass their own ref so there is one owner and no
	// ref-merging. Omit to let the hook manage its own internal ref.
	containerRef?: React.RefObject<HTMLDivElement | null>;
	// Optional controlled pan. When provided the hook delegates pan state to
	// the parent; when omitted the hook owns pan state internally (uncontrolled).
	panX?: number;
	panY?: number;
	onPanChange?: (x: number, y: number) => void;
}

export function useCanvasGestures({
	zoom,
	onZoomChange,
	minZoom = 0.5,
	maxZoom = 1.5,
	containerRef,
	panX: controlledPanX,
	panY: controlledPanY,
	onPanChange,
}: UseCanvasGesturesOptions) {
	const isControlled = onPanChange !== undefined;

	// Internal state — only drives rendering in uncontrolled mode.
	const [internalPanX, setInternalPanX] = useState(0);
	const [internalPanY, setInternalPanY] = useState(0);

	const panX = isControlled ? (controlledPanX ?? 0) : internalPanX;
	const panY = isControlled ? (controlledPanY ?? 0) : internalPanY;

	const [isPanning, setIsPanning] = useState(false);

	const internalRef = useRef<HTMLDivElement>(null);
	const outerRef = containerRef ?? internalRef;
	const panStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
	// Write-ahead ref — always holds the latest pan values so gesture handlers
	// and the wheel callback can read them without stale closure issues.
	const currentPanRef = useRef({ x: panX, y: panY });
	const pannedRef = useRef(false);

	// Keep write-ahead ref in sync when the parent drives pan (e.g. snapToFit).
	useEffect(() => {
		if (isControlled) {
			currentPanRef.current = { x: controlledPanX ?? 0, y: controlledPanY ?? 0 };
		}
	}, [isControlled, controlledPanX, controlledPanY]);

	// Stable refs so the wheel handler and writePan don't need to be re-registered.
	const zoomRef = useRef(zoom);
	const onZoomChangeRef = useRef(onZoomChange);
	const onPanChangeRef = useRef(onPanChange);
	useEffect(() => { zoomRef.current = zoom; }, [zoom]);
	useEffect(() => { onZoomChangeRef.current = onZoomChange; }, [onZoomChange]);
	useEffect(() => { onPanChangeRef.current = onPanChange; }, [onPanChange]);

	// Single write path for pan — routes to controlled callback or internal state.
	const writePan = useCallback((x: number, y: number) => {
		currentPanRef.current = { x, y };
		if (onPanChangeRef.current) {
			onPanChangeRef.current(x, y);
		} else {
			setInternalPanX(x);
			setInternalPanY(y);
		}
	}, []);

	// Wheel pinch-zoom toward cursor — registered once, reads zoom/pan via refs.
	useEffect(() => {
		const el = outerRef.current;
		if (!el) return;
		const onWheel = (e: WheelEvent) => {
			if (!e.ctrlKey) return;
			e.preventDefault();
			const newZoom = Math.max(minZoom, Math.min(maxZoom, zoomRef.current - e.deltaY * 0.005));
			const rect = el.getBoundingClientRect();
			const cursorX = e.clientX - rect.left;
			const cursorY = e.clientY - rect.top;
			const ratio = newZoom / zoomRef.current;
			const newPanX = cursorX - (cursorX - currentPanRef.current.x) * ratio;
			const newPanY = cursorY - (cursorY - currentPanRef.current.y) * ratio;
			writePan(newPanX, newPanY);
			onZoomChangeRef.current(newZoom);
		};
		el.addEventListener("wheel", onWheel, { passive: false });
		return () => el.removeEventListener("wheel", onWheel);
	}, [minZoom, maxZoom, writePan]);

	// Returns screen coordinates converted to world units.
	// Divide by pixelsPerUnit in the consumer to get world units.
	const screenToWorld = useCallback((screenX: number, screenY: number) => {
		if (!outerRef.current) return { x: 0, y: 0 };
		const rect = outerRef.current.getBoundingClientRect();
		return {
			x: (screenX - rect.left - currentPanRef.current.x) / zoomRef.current,
			y: (screenY - rect.top - currentPanRef.current.y) / zoomRef.current,
		};
	}, []);

	// Returns whether a pan occurred since the last call and resets the flag.
	// Use in onClick to distinguish a click from the end of a pan gesture.
	const consumeHasPanned = useCallback(() => {
		const val = pannedRef.current;
		pannedRef.current = false;
		return val;
	}, []);

	const onPointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
		e.currentTarget.setPointerCapture(e.pointerId);
		panStartRef.current = {
			x: e.clientX,
			y: e.clientY,
			panX: currentPanRef.current.x,
			panY: currentPanRef.current.y,
		};
		setIsPanning(true);
	}, []);

	const onPointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
		if (!panStartRef.current) return;
		const dx = e.clientX - panStartRef.current.x;
		const dy = e.clientY - panStartRef.current.y;
		if (Math.hypot(dx, dy) > 4) pannedRef.current = true;
		writePan(panStartRef.current.panX + dx, panStartRef.current.panY + dy);
	}, [writePan]);

	const onPointerUp = useCallback(() => {
		panStartRef.current = null;
		setIsPanning(false);
	}, []);

	const onPointerLeave = useCallback(() => {
		panStartRef.current = null;
		setIsPanning(false);
	}, []);

	return {
		panX,
		panY,
		isPanning,
		outerRef,
		gestureHandlers: { onPointerDown, onPointerMove, onPointerUp, onPointerLeave },
		screenToWorld,
		setPan: writePan,
		consumeHasPanned,
	};
}
