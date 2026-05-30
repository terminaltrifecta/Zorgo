import { Table } from "../schemas";
import { EditorView } from "../interfaces";

export interface TablesBoundingBox {
	minX: number;
	minY: number;
	maxX: number;
	maxY: number;
	width: number;
	height: number;
}

export function getTablesBoundingBox(tables: Table[]): TablesBoundingBox {
	const minX = Math.min(...tables.map((t) => t.x));
	const minY = Math.min(...tables.map((t) => t.y));
	const maxX = Math.max(...tables.map((t) => t.x + t.w));
	const maxY = Math.max(...tables.map((t) => t.y + t.h));
	return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY };
}

/**
 * Computes zoom + world-space center to frame a bounding box within a container.
 * The result is display-agnostic — consumers convert centerX/Y to their own pan model.
 */
export function computeFitViewport(
	bbox: TablesBoundingBox,
	containerW: number,
	containerH: number,
	pixelsPerUnit: number,
	zoomRange: { min: number; max: number },
): EditorView {
	const padding = 0.8;
	const zoomToFitW = (containerW * padding) / (bbox.width * pixelsPerUnit);
	const zoomToFitH = (containerH * padding) / (bbox.height * pixelsPerUnit);
	const zoom = Math.max(
		zoomRange.min,
		Math.min(zoomRange.max, Math.min(zoomToFitW, zoomToFitH)),
	);
	return {
		zoom,
		centerX: bbox.minX + bbox.width / 2,
		centerY: bbox.minY + bbox.height / 2,
	};
}
