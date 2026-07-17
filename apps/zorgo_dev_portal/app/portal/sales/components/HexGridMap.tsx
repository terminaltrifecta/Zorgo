"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { cellToBoundary, polygonToCells } from "h3-js";
import { importLibrary } from "@googlemaps/js-api-loader";
import SalesStore from "@zorgo/universal/store/SalesStore";
import { getBlockDisplayStatus, BLOCK_DISPLAY_STATUS_COLORS, H3_RESOLUTION } from "@zorgo";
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
    const PolygonRef = useRef<typeof google.maps.Polygon | null>(null);
    const polygonsRef = useRef<Map<string, google.maps.Polygon>>(new Map());
    const [cellIds, setCellIds] = useState<string[]>([]);
    const [zoomedOut, setZoomedOut] = useState(true);
    const blocks = SalesStore((s) => s.blocks);

    useEffect(() => {
        if (!containerRef.current) return;
        let cancelled = false;

        initializeMaps();

        Promise.all([importLibrary("maps"), getCurrentPosition()]).then(([mapsLibrary, coords]) => {
            if (cancelled || !containerRef.current || mapRef.current) return;

            const { Map, Polygon } = mapsLibrary as google.maps.MapsLibrary;
            PolygonRef.current = Polygon;

            const map = new Map(containerRef.current, {
                center: coords ? { lat: coords.latitude, lng: coords.longitude } : FALLBACK_CENTER,
                zoom: coords ? MIN_ZOOM_FOR_GRID : DEFAULT_ZOOM,
                styles: [{ featureType: "poi", stylers: [{ visibility: "off" }] }],
            });
            mapRef.current = map;

            const onIdle = () => {
                const bounds = map.getBounds();
                const zoom = map.getZoom();
                const belowMinZoom = zoom == null || zoom < MIN_ZOOM_FOR_GRID;
                setZoomedOut(belowMinZoom);
                setCellIds(bounds && !belowMinZoom ? boundsToCellIds(bounds) : []);
            };
            map.addListener("idle", onIdle);
        });

        return () => { cancelled = true; };
    }, []);

    const visibleCellIds = useMemo(
        () => (cellIds.length <= MAX_VISIBLE_CELLS ? cellIds : []),
        [cellIds],
    );

    useEffect(() => {
        if (visibleCellIds.length > 0) void SalesStore.getState().loadBlocks(visibleCellIds);
    }, [visibleCellIds]);

    useEffect(() => {
        const map = mapRef.current;
        const Polygon = PolygonRef.current;
        if (!map || !Polygon) return;

        const seen = new Set(visibleCellIds);
        for (const cellId of visibleCellIds) {
            const color = BLOCK_DISPLAY_STATUS_COLORS[getBlockDisplayStatus(blocks[cellId])];

            const existing = polygonsRef.current.get(cellId);
            if (existing) {
                existing.setOptions({ strokeColor: color, fillColor: color });
                continue;
            }

            const path = cellToBoundary(cellId).map(([lat, lng]) => ({ lat, lng }));
            polygonsRef.current.set(
                cellId,
                new Polygon({
                    paths: path,
                    map,
                    strokeColor: color,
                    strokeOpacity: 0.6,
                    strokeWeight: 1,
                    fillColor: color,
                    fillOpacity: 0.25,
                }),
            );
        }

        for (const [cellId, polygon] of polygonsRef.current) {
            if (!seen.has(cellId)) {
                polygon.setMap(null);
                polygonsRef.current.delete(cellId);
            }
        }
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
