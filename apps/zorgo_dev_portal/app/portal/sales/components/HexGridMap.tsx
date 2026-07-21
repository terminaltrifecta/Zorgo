"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { polygonToCells } from "h3-js";
import { importLibrary } from "@googlemaps/js-api-loader";
import { GoogleMapsOverlay } from "@deck.gl/google-maps";
import { H3HexagonLayer } from "@deck.gl/geo-layers";
import SalesStore from "@zorgo/universal/store/SalesStore";
import {
    BLOCK_UNSCANNED_COLOR,
    BLOCK_OPPORTUNITY_COLOR,
    BLOCK_ACQUISITION_COLOR,
    H3_RESOLUTION,
    type SalesBlock,
} from "@zorgo";
import { initializeMaps, getCurrentPosition } from "@/lib/googleMaps";
import { useFilterStore } from "@/store/FilterStore";
import { useDebounce } from "@zorgo/universal/hooks/useDebounce";
import { BlockLegend } from "./BlockLegend";

const DEFAULT_ZOOM = 5;

// ponytail: below this, polygonToCells at res-8 would enumerate into the
// millions of hexes over a state/continent-sized viewport and block the main
// thread for tens of seconds. Raise if MAX_VISIBLE_CELLS is ever raised too.
const MIN_ZOOM_FOR_GRID = 10;

// ponytail: hard cap, not a zoom threshold — a zoomed-out viewport can otherwise
// resolve to hundreds of thousands of res-8 hexes and hang the tab. Raise if a
// future ticket needs a wider default view.
const MAX_VISIBLE_CELLS = 500;

// Counts beyond these look "maxed out" — no need for finer color resolution
// past a handful of leads/customers in one hex. See ADR-0009.
const OPPORTUNITY_SATURATION_COUNT = 6;
const ACQUISITION_SATURATION_COUNT = 4;

const FALLBACK_CENTER = { lat: 39.8283, lng: -98.5795 };

// Dark monochrome theme (Q: "I kind of wanted it to be dark themed monochrome") —
// desaturated everywhere, POI/transit hidden, muted road/water contrast.
const DARK_MAP_STYLE: google.maps.MapTypeStyle[] = [
    { elementType: "geometry", stylers: [{ color: "#1a1a1a" }] },
    { elementType: "labels.text.fill", stylers: [{ color: "#8a8a8a" }] },
    { elementType: "labels.text.stroke", stylers: [{ color: "#1a1a1a" }] },
    { featureType: "poi", stylers: [{ visibility: "off" }] },
    { featureType: "transit", stylers: [{ visibility: "off" }] },
    { featureType: "road", elementType: "geometry", stylers: [{ color: "#2b2b2b" }] },
    { featureType: "road", elementType: "labels.text.fill", stylers: [{ color: "#6b6b6b" }] },
    { featureType: "administrative", elementType: "geometry", stylers: [{ color: "#3a3a3a" }] },
    { featureType: "water", elementType: "geometry", stylers: [{ color: "#0f0f0f" }] },
];

function hexToRgb(hex: string): [number, number, number] {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const UNSCANNED_RGB = hexToRgb(BLOCK_UNSCANNED_COLOR);
const OPPORTUNITY_RGB = hexToRgb(BLOCK_OPPORTUNITY_COLOR);
const ACQUISITION_RGB = hexToRgb(BLOCK_ACQUISITION_COLOR);

function lerpAlpha(count: number, saturationCount: number, min: number, max: number): number {
    const t = Math.min(Math.max(count, 0) / saturationCount, 1);
    return min + t * (max - min);
}

function blendToward(rgb: [number, number, number], target: [number, number, number], t: number): [number, number, number] {
    return [rgb[0] + (target[0] - rgb[0]) * t, rgb[1] + (target[1] - rgb[1]) * t, rgb[2] + (target[2] - rgb[2]) * t];
}

const WHITE: [number, number, number] = [255, 255, 255];
const SELECTED_BLEND = 0.45;
const HOVERED_BLEND = 0.2;

// A block reads as opportunity (blue) once it's been scanned (has a sales_blocks
// row) or has any researched unconverted lead — not merely because it surfaced in
// the response, which also happens for acquired-via-location blocks that stay grey.
function isOpportunity(block: SalesBlock | undefined): boolean {
    return (block?.opportunity_count ?? 0) > 0 || block?.status != null;
}

function opportunityFillColor(block: SalesBlock | undefined, selected: boolean, hovered: boolean): [number, number, number, number] {
    const [rgb, alpha] = isOpportunity(block)
        ? [OPPORTUNITY_RGB, lerpAlpha(block!.opportunity_count ?? 0, OPPORTUNITY_SATURATION_COUNT, 64, 200)]
        : [UNSCANNED_RGB, 64];
    const blend = selected ? SELECTED_BLEND : hovered ? HOVERED_BLEND : 0;
    return [...blendToward(rgb as [number, number, number], WHITE, blend), alpha as number];
}

function opportunityLineColor(block: SalesBlock | undefined, selected: boolean, hovered: boolean): [number, number, number, number] {
    const [rgb, alpha] = isOpportunity(block) ? [OPPORTUNITY_RGB, 100] : [UNSCANNED_RGB, 80];
    const blend = selected ? SELECTED_BLEND + 0.2 : hovered ? HOVERED_BLEND + 0.2 : 0;
    return [...blendToward(rgb as [number, number, number], WHITE, blend), alpha as number];
}

function acquisitionFillColor(block: SalesBlock | undefined, selected: boolean, hovered: boolean): [number, number, number, number] {
    const count = block?.acquisition_count ?? 0;
    if (count <= 0) return [0, 0, 0, 0];
    const blend = selected ? SELECTED_BLEND : hovered ? HOVERED_BLEND : 0;
    return [...blendToward(ACQUISITION_RGB, WHITE, blend), lerpAlpha(count, ACQUISITION_SATURATION_COUNT, 90, 220)];
}

function boundsToCellIds(bounds: google.maps.LatLngBounds): string[] {
    const ne = bounds.getNorthEast();
    const sw = bounds.getSouthWest();
    const latPad = (ne.lat() - sw.lat()) * 0.15;
    const lngPad = (ne.lng() - sw.lng()) * 0.15;
    const polygon: [number, number][] = [
        [ne.lat() + latPad, sw.lng() - lngPad],
        [ne.lat() + latPad, ne.lng() + lngPad],
        [sw.lat() - latPad, ne.lng() + lngPad],
        [sw.lat() - latPad, sw.lng() - lngPad],
    ];
    return polygonToCells(polygon, H3_RESOLUTION);
}

export function HexGridMap() {
    const containerRef = useRef<HTMLDivElement>(null);
    const mapRef = useRef<google.maps.Map | null>(null);
    const overlayRef = useRef<GoogleMapsOverlay | null>(null);
    const [cellIds, setCellIds] = useState<string[]>([]);
    const [zoomedOut, setZoomedOut] = useState(true);
    const [hoveredId, setHoveredId] = useState<string | null>(null);
    const blockValue = useFilterStore((s) => s.values.block);
    const selectedIds = useMemo(() => new Set(blockValue ? blockValue.split(",") : []), [blockValue]);
    const selectedIdsRef = useRef(selectedIds);
    const blocks = SalesStore((s) => s.blocks);

    useEffect(() => {
        selectedIdsRef.current = selectedIds;
    }, [selectedIds]);

    useEffect(() => {
        if (!containerRef.current) return;
        let cancelled = false;
        const el = containerRef.current;

        initializeMaps();

        Promise.all([importLibrary("maps"), getCurrentPosition()]).then(([mapsLibrary, coords]) => {
            if (cancelled || !containerRef.current || mapRef.current) return;

            const { Map } = mapsLibrary as google.maps.MapsLibrary;

            const map = new Map(containerRef.current, {
                center: coords ? { lat: coords.latitude, lng: coords.longitude } : FALLBACK_CENTER,
                zoom: coords ? MIN_ZOOM_FOR_GRID : DEFAULT_ZOOM,
                styles: DARK_MAP_STYLE,
                disableDefaultUI: true,
                draggable: false, // native drag-pan off; left-drag paints selection, right-drag pans (below)
                scrollwheel: false, // wheel is handled manually below
            });
            mapRef.current = map;

            // interleaved defaults to true, which requires a vector-rendering map (a `mapId`
            // we don't set) — force the plain overlaid-canvas mode instead.
            const overlay = new GoogleMapsOverlay({ layers: [], interleaved: false });
            overlay.setMap(map);
            overlayRef.current = overlay;

            const onIdle = () => {
                const bounds = map.getBounds();
                const zoom = map.getZoom();
                const belowMinZoom = zoom == null || zoom < MIN_ZOOM_FOR_GRID;
                setZoomedOut(belowMinZoom);
                setCellIds(bounds && !belowMinZoom ? boundsToCellIds(bounds) : []);
            };
            map.addListener("idle", onIdle);
        });

        const relativePoint = (e: PointerEvent) => {
            const rect = el.getBoundingClientRect();
            return { x: e.clientX - rect.left, y: e.clientY - rect.top };
        };
        const pickAt = (point: { x: number; y: number }) => {
            try {
                return overlayRef.current?.pickObject({ ...point, layerIds: ["sales-blocks"] })?.object as
                    | string
                    | undefined;
            } catch {
                return undefined;
            }
        };

        const panByPixels = (dx: number, dy: number) => {
            const map = mapRef.current;
            const projection = map?.getProjection();
            const center = map?.getCenter();
            if (!map || !projection || !center) return;
            const scale = 2 ** (map.getZoom() ?? DEFAULT_ZOOM);
            const point = projection.fromLatLngToPoint(center);
            if (!point) return;
            const newCenter = projection.fromPointToLatLng(
                new google.maps.Point(point.x + dx / scale, point.y + dy / scale),
            );
            if (!newCenter) return;
            map.moveCamera({ center: newCenter });
        };

        let panLast: { x: number; y: number } | null = null;
        let paintMode: "add" | "remove" | null = null;
        let paintedThisGesture: Set<string> | null = null;

        const writeSelection = (next: Set<string>) => {
            selectedIdsRef.current = next;
            useFilterStore.getState().setValue("block", next.size ? [...next].join(",") : undefined);
        };
        const paint = (cellId: string | undefined) => {
            if (!cellId || !paintMode || paintedThisGesture?.has(cellId)) return;
            paintedThisGesture?.add(cellId);
            const next = new Set(selectedIdsRef.current);
            if (paintMode === "add") next.add(cellId);
            else next.delete(cellId);
            writeSelection(next);
        };

        const onPointerDown = (e: PointerEvent) => {
            if (!mapRef.current) return;
            if (e.button === 2) {
                panLast = { x: e.clientX, y: e.clientY };
                return;
            }
            if (e.button !== 0) return;
            const point = relativePoint(e);
            const cellId = pickAt(point);
            paintMode = cellId ? (selectedIdsRef.current.has(cellId) ? "remove" : "add") : "add";
            paintedThisGesture = new Set();
            paint(cellId);
        };
        const onPointerMove = (e: PointerEvent) => {
            if (panLast && mapRef.current) {
                panByPixels(panLast.x - e.clientX, panLast.y - e.clientY);
                panLast = { x: e.clientX, y: e.clientY };
                return;
            }
            const point = relativePoint(e);
            if (!paintMode) {
                setHoveredId(pickAt(point) ?? null);
                return;
            }
            paint(pickAt(point));
        };
        const onPointerUp = () => {
            panLast = null;
            paintMode = null;
            paintedThisGesture = null;
        };
        const onContextMenu = (e: MouseEvent) => e.preventDefault();
        const onWheel = (e: WheelEvent) => {
            if (!mapRef.current) return;
            e.preventDefault();
            const zoom = Math.round(mapRef.current.getZoom() ?? DEFAULT_ZOOM);
            mapRef.current.setZoom(zoom + (e.deltaY < 0 ? 1 : -1));
        };
        el.addEventListener("pointerdown", onPointerDown);
        window.addEventListener("pointermove", onPointerMove);
        window.addEventListener("pointerup", onPointerUp);
        el.addEventListener("contextmenu", onContextMenu);
        el.addEventListener("wheel", onWheel, { passive: false });

        return () => {
            cancelled = true;
            el.removeEventListener("pointerdown", onPointerDown);
            window.removeEventListener("pointermove", onPointerMove);
            window.removeEventListener("pointerup", onPointerUp);
            el.removeEventListener("contextmenu", onContextMenu);
            el.removeEventListener("wheel", onWheel);
        };
    }, []);

    const visibleCellIds = useMemo(
        () => (cellIds.length <= MAX_VISIBLE_CELLS ? cellIds : []),
        [cellIds],
    );

    // Debounced separately from visibleCellIds (which drives the layer render
    // instantly) — panning/zooming can fire `idle` many times in quick
    // succession, and each one shouldn't kick off its own fetch.
    const fetchCellIds = useDebounce(visibleCellIds, 350);
    useEffect(() => {
        if (fetchCellIds.length > 0) void SalesStore.getState().loadBlocks(fetchCellIds);
    }, [fetchCellIds]);

    useEffect(() => {
        const overlay = overlayRef.current;
        if (!overlay) return;

        overlay.setProps({
            layers: [
                new H3HexagonLayer<string>({
                    id: "sales-blocks",
                    data: visibleCellIds,
                    getHexagon: (cellId) => cellId,
                    getFillColor: (cellId) => opportunityFillColor(blocks[cellId], selectedIds.has(cellId), hoveredId === cellId),
                    getLineColor: (cellId) => opportunityLineColor(blocks[cellId], selectedIds.has(cellId), hoveredId === cellId),
                    lineWidthUnits: "pixels",
                    filled: true,
                    stroked: true,
                    extruded: false,
                    lineWidthMinPixels: 1,
                    pickable: true,
                    autoHighlight: false,
                    updateTriggers: {
                        getFillColor: [blocks, selectedIds, hoveredId],
                        getLineColor: [blocks, selectedIds, hoveredId],
                    },
                }),
                new H3HexagonLayer<string>({
                    id: "sales-blocks-acquisition",
                    data: visibleCellIds,
                    getHexagon: (cellId) => cellId,
                    getFillColor: (cellId) => acquisitionFillColor(blocks[cellId], selectedIds.has(cellId), hoveredId === cellId),
                    coverage: 0.55,
                    filled: true,
                    stroked: false,
                    extruded: false,
                    pickable: false,
                    updateTriggers: { getFillColor: [blocks, selectedIds, hoveredId] },
                }),
            ],
        });
    }, [visibleCellIds, blocks, selectedIds, hoveredId]);

    return (
        <div className="relative rounded-2xl border border-faintWhite bg-lighterBg overflow-hidden">
            <div ref={containerRef} className="h-[600px] w-full" />
            <BlockLegend />
            {selectedIds.size > 0 && (
                <div className="absolute top-3 right-3 flex items-center gap-2 rounded-xl border border-white/15 bg-darkerBg/90 px-3 py-1.5 text-xs text-white/70">
                    <span>{selectedIds.size} block{selectedIds.size === 1 ? "" : "s"} selected</span>
                    <button
                        onClick={() => useFilterStore.getState().setValue("block", undefined)}
                        className="text-white/50 hover:text-white transition-colors"
                    >
                        Deselect all
                    </button>
                </div>
            )}
            {(zoomedOut || cellIds.length > MAX_VISIBLE_CELLS) && (
                <div className="absolute top-3 left-1/2 -translate-x-1/2 rounded-xl border border-white/15 bg-darkerBg/90 px-3 py-1.5 text-xs text-white/70">
                    Zoom in to see blocks
                </div>
            )}
        </div>
    );
}
