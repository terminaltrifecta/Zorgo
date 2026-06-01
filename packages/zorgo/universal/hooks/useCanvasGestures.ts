import { useCallback, useEffect, useRef, useState } from "react";
import React from "react";

interface UseCanvasGesturesOptions {
	zoom: number;
	onZoomChange: (zoom: number) => void;
	minZoom?: number;
	maxZoom?: number;
}

export function useCanvasGestures({
	zoom,
	onZoomChange,
	minZoom = 0.5,
	maxZoom = 1.5,
}: UseCanvasGesturesOptions) {
	const [panX, setPanX] = useState(0);
	const [panY, setPanY] = useState(0);
	const [isPanning, setIsPanning] = useState(false);

	const outerRef = useRef<HTMLDivElement>(null);
	const panStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
	const currentPanRef = useRef({ x: 0, y: 0 });
	const pannedRef = useRef(false);

	// Refs so wheel handler doesn't need to be re-registered on every zoom change
	const zoomRef = useRef(zoom);
	const onZoomChangeRef = useRef(onZoomChange);
	useEffect(() => { zoomRef.current = zoom; }, [zoom]);
	useEffect(() => { onZoomChangeRef.current = onZoomChange; }, [onZoomChange]);

	const setPan = useCallback((x: number, y: number) => {
		currentPanRef.current = { x, y };
		setPanX(x);
		setPanY(y);
	}, []);

	// Wheel pinch-zoom toward cursor — registered once, reads zoom via ref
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
			currentPanRef.current = { x: newPanX, y: newPanY };
			setPanX(newPanX);
			setPanY(newPanY);
			onZoomChangeRef.current(newZoom);
		};
		el.addEventListener("wheel", onWheel, { passive: false });
		return () => el.removeEventListener("wheel", onWheel);
	}, [minZoom, maxZoom]);

	// Returns canvas-space coordinates (divide by pixelsPerUnit in the consumer for world units)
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
		const newX = panStartRef.current.panX + dx;
		const newY = panStartRef.current.panY + dy;
		currentPanRef.current = { x: newX, y: newY };
		setPanX(newX);
		setPanY(newY);
	}, []);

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
		setPan,
		consumeHasPanned,
	};
}
