"use client";

import React from "react";
import { useCanvasGestures } from "../../hooks/useCanvasGestures";

const GRID_SPACING = 20;

interface CanvasGestureHandlerProps {
	zoom: number;
	onZoomChange: (zoom: number) => void;
	minZoom?: number;
	maxZoom?: number;
	showGrid?: boolean;
	cursor?: string;
	className?: string;
	children?: React.ReactNode;
	onClick?: (e: React.MouseEvent) => void;
}

export function CanvasGestureHandler({
	zoom,
	onZoomChange,
	minZoom,
	maxZoom,
	showGrid = false,
	cursor,
	className,
	children,
	onClick,
}: CanvasGestureHandlerProps) {
	const { panX, panY, isPanning, outerRef, gestureHandlers, consumeHasPanned } = useCanvasGestures({
		zoom,
		onZoomChange,
		minZoom,
		maxZoom,
	});

	const gridPx = GRID_SPACING * zoom;
	const gridOffsetX = ((panX % gridPx) + gridPx) % gridPx;
	const gridOffsetY = ((panY % gridPx) + gridPx) % gridPx;

	const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
		if (consumeHasPanned()) return;
		onClick?.(e);
	};

	return (
		<div
			ref={outerRef}
			className={className ?? "relative min-h-0 flex-1 overflow-hidden select-none"}
			style={{
				cursor: cursor ?? (isPanning ? "grabbing" : "grab"),
				...(showGrid && {
					backgroundImage: "radial-gradient(circle, rgba(255,255,255,0.1) 1px, transparent 1px)",
					backgroundSize: `${gridPx}px ${gridPx}px`,
					backgroundPosition: `${gridOffsetX}px ${gridOffsetY}px`,
				}),
			}}
			{...gestureHandlers}
			onClick={handleClick}
		>
			<div
				className="absolute origin-top-left"
				style={{ transform: `translate(${panX}px, ${panY}px) scale(${zoom})` }}
			>
				{children}
			</div>
		</div>
	);
}
