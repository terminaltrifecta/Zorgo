"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { polygonToCells } from "h3-js";
import { importLibrary } from "@googlemaps/js-api-loader";
import { GoogleMapsOverlay } from "@deck.gl/google-maps";
import { H3HexagonLayer } from "@deck.gl/geo-layers";
import SalesStore from "@zorgo/universal/store/SalesStore";
import { getBlockDisplayStatus, BLOCK_DISPLAY_STATUS_COLORS, H3_RESOLUTION, type BlockDisplayStatus } from "@zorgo";
import { initializeMaps, getCurrentPosition } from "@/lib/googleMaps";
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

function fillColor(status: BlockDisplayStatus): [number, number, number, number] {
    const [r, g, b] = hexToRgb(BLOCK_DISPLAY_STATUS_COLORS[status]);
    return [r, g, b, 64]; // ~0.25 opacity, matches prior Polygon fillOpacity
}

function lineColor(status: BlockDisplayStatus): [number, number, number, number] {
    const [r, g, b] = hexToRgb(BLOCK_DISPLAY_STATUS_COLORS[status]);
    return [r, g, b, 153]; // ~0.6 opacity, matches prior Polygon strokeOpacity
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
    const blocks = SalesStore((s) => s.blocks);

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
                draggable: false, // native drag-pan off; ⌘/Ctrl+drag pan is handled below so plain drag is free for block multiselect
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

        // ponytail: only the ⌘/Ctrl+drag pan half of the control scheme lives here.
        // Plain-drag multiselect is Phase 5 (drag-select-to-preview, not built yet) —
        // this just keeps native drag-pan off so plain drag is free for that to consume.
        let panLast: { x: number; y: number } | null = null;
        const onPointerDown = (e: PointerEvent) => {
            if (!mapRef.current || (!e.metaKey && !e.ctrlKey)) return;
            panLast = { x: e.clientX, y: e.clientY };
        };
        const onPointerMove = (e: PointerEvent) => {
            if (!panLast || !mapRef.current) return;
            mapRef.current.panBy(panLast.x - e.clientX, panLast.y - e.clientY);
            panLast = { x: e.clientX, y: e.clientY };
        };
        const onPointerUp = () => { panLast = null; };
        el.addEventListener("pointerdown", onPointerDown);
        window.addEventListener("pointermove", onPointerMove);
        window.addEventListener("pointerup", onPointerUp);

        return () => {
            cancelled = true;
            el.removeEventListener("pointerdown", onPointerDown);
            window.removeEventListener("pointermove", onPointerMove);
            window.removeEventListener("pointerup", onPointerUp);
        };
    }, []);

    const visibleCellIds = useMemo(
        () => (cellIds.length <= MAX_VISIBLE_CELLS ? cellIds : []),
        [cellIds],
    );

    useEffect(() => {
        if (visibleCellIds.length > 0) void SalesStore.getState().loadBlocks(visibleCellIds);
    }, [visibleCellIds]);

    useEffect(() => {
        const overlay = overlayRef.current;
        if (!overlay) return;

        overlay.setProps({
            layers: [
                new H3HexagonLayer<string>({
                    id: "sales-blocks",
                    data: visibleCellIds,
                    getHexagon: (cellId) => cellId,
                    getFillColor: (cellId) => fillColor(getBlockDisplayStatus(blocks[cellId])),
                    getLineColor: (cellId) => lineColor(getBlockDisplayStatus(blocks[cellId])),
                    filled: true,
                    stroked: true,
                    lineWidthMinPixels: 1,
                    updateTriggers: { getFillColor: blocks, getLineColor: blocks },
                }),
            ],
        });
    }, [visibleCellIds, blocks]);

    return (
        <div className="relative rounded-2xl border border-faintWhite bg-lighterBg overflow-hidden">
            <div ref={containerRef} className="h-[600px] w-full" />
            <BlockLegend />
            {(zoomedOut || cellIds.length > MAX_VISIBLE_CELLS) && (
                <div className="absolute top-3 left-1/2 -translate-x-1/2 rounded-xl border border-white/15 bg-darkerBg/90 px-3 py-1.5 text-xs text-white/70">
                    Zoom in to see blocks
                </div>
            )}
        </div>
    );
}
