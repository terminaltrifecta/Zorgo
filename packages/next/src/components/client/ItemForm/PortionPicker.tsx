"use client";

import type { PortionScheme } from "@zorgo/universal/schemas";
import {
    divisionsFor,
    portionLabel,
} from "@zorgo/universal/utils/portionUtils";

function cn(...parts: Array<string | undefined | false>) {
    return parts.filter(Boolean).join(" ");
}

/**
 * Section pickers. One per geometry, all with the same props and all dumb: they
 * draw `divisions` sections, highlight `active`, shade `covered`, and call
 * `onSelect`. Every indexing rule lives in the scheme and in portionUtils —
 * a renderer never decides what section 2 means. See docs/portions.md §4.
 */
export interface PortionShapeProps {
    divisions: number;
    active: number | null;
    /** Sections already carrying the selection being edited, shaded not selected. */
    covered?: number[];
    onSelect: (index: number | null) => void;
}

const SECTION_FILL = "var(--color-background-elevated, #fff)";

function sectionClass(isActive: boolean, isCovered: boolean) {
    return cn(
        "transition-all duration-200 cursor-pointer",
        isActive
            ? "fill-primary stroke-primary"
            : isCovered
              ? "fill-primary/30 stroke-foreground/20"
              : "stroke-foreground/20 hover:fill-primary/10",
    );
}

/** Contiguous arcs from 12 o'clock, counter-clockwise. */
function RadialPicker({ divisions, active, covered = [], onSelect }: PortionShapeProps) {
    const r = 48;
    const step = (2 * Math.PI) / divisions;

    return (
        <svg viewBox="0 0 100 100" className="w-32 h-32" role="group">
            {Array.from({ length: divisions }, (_, i) => {
                const index = i + 1;
                // -90deg puts section 1 at 12 o'clock; negative sweep = counter-clockwise
                const from = -Math.PI / 2 - i * step;
                const to = from - step;
                const [x1, y1] = [50 + r * Math.cos(from), 50 + r * Math.sin(from)];
                const [x2, y2] = [50 + r * Math.cos(to), 50 + r * Math.sin(to)];

                const d =
                    divisions === 1
                        ? `M 50 2 A ${r} ${r} 0 1 0 49.9 2 Z`
                        : `M 50 50 L ${x1} ${y1} A ${r} ${r} 0 ${step > Math.PI ? 1 : 0} 0 ${x2} ${y2} Z`;

                return (
                    <path
                        key={index}
                        d={d}
                        strokeWidth={2}
                        style={{ fill: SECTION_FILL }}
                        className={sectionClass(active === index, covered.includes(index))}
                        onClick={() => onSelect(active === index ? null : index)}
                    />
                );
            })}
        </svg>
    );
}

/** CSS grid, column-major fill: down the left column, then the next. */
function GridPicker({ divisions, active, covered = [], onSelect }: PortionShapeProps) {
    const cols = Math.ceil(Math.sqrt(divisions));
    const rows = Math.ceil(divisions / cols);

    return (
        <div
            className="grid gap-1 w-32 h-32"
            style={{
                gridTemplateColumns: `repeat(${cols}, 1fr)`,
                gridTemplateRows: `repeat(${rows}, 1fr)`,
                gridAutoFlow: "column",
            }}
        >
            {Array.from({ length: divisions }, (_, i) => {
                const index = i + 1;
                return (
                    <button
                        key={index}
                        type="button"
                        aria-pressed={active === index}
                        onClick={() => onSelect(active === index ? null : index)}
                        className={cn(
                            "rounded-lg border-3 transition-all duration-200",
                            active === index
                                ? "bg-primary border-primary"
                                : covered.includes(index)
                                  ? "bg-primary/30 border-foreground/15"
                                  : "bg-background-elevated border-foreground/15 hover:bg-primary/10",
                        )}
                    />
                );
            })}
        </div>
    );
}

/** Horizontal bar segments, one end to the other. */
function LinearPicker({ divisions, active, covered = [], onSelect }: PortionShapeProps) {
    return (
        <div className="flex flex-row w-full max-w-xs h-12 gap-1">
            {Array.from({ length: divisions }, (_, i) => {
                const index = i + 1;
                return (
                    <button
                        key={index}
                        type="button"
                        aria-pressed={active === index}
                        onClick={() => onSelect(active === index ? null : index)}
                        className={cn(
                            "flex-1 rounded-lg border-3 transition-all duration-200",
                            active === index
                                ? "bg-primary border-primary"
                                : covered.includes(index)
                                  ? "bg-primary/30 border-foreground/15"
                                  : "bg-background-elevated border-foreground/15 hover:bg-primary/10",
                        )}
                    />
                );
            })}
        </div>
    );
}

/** Equal shares of a countable quantity — no geometry, just labelled buttons. */
function CountPicker({
    divisions,
    active,
    covered = [],
    onSelect,
    scheme,
}: PortionShapeProps & { scheme: Pick<PortionScheme, "geometry"> }) {
    return (
        <div className="flex flex-row flex-wrap gap-2">
            {Array.from({ length: divisions }, (_, i) => {
                const index = i + 1;
                return (
                    <button
                        key={index}
                        type="button"
                        aria-pressed={active === index}
                        onClick={() => onSelect(active === index ? null : index)}
                        className={cn(
                            "px-4 py-2 rounded-xl border-3 font-semibold transition-all duration-200",
                            active === index
                                ? "bg-primary text-primary-foreground border-primary"
                                : covered.includes(index)
                                  ? "bg-primary/30 border-foreground/15"
                                  : "bg-background-elevated border-foreground/15 hover:bg-primary/10",
                        )}
                    >
                        {portionLabel(`${index}/${divisions}`, scheme)}
                    </button>
                );
            })}
        </div>
    );
}

export interface PortionPickerProps extends PortionShapeProps {
    scheme: PortionScheme;
    onDivisionsChange: (divisions: number) => void;
    className?: string;
}

/**
 * The one portion control: a cut selector plus the geometry's shape. Adding a
 * geometry means adding a `portion_geometry` enum value and a case here, in the
 * same change — which is exactly why geometry is a closed enum.
 */
export function PortionPicker({
    scheme,
    divisions,
    active,
    covered,
    onSelect,
    onDivisionsChange,
    className,
}: PortionPickerProps) {
    const cuts = divisionsFor(scheme);
    const shapeProps = { divisions, active, covered, onSelect };

    return (
        <div className={cn("flex flex-col gap-4 items-center", className)}>
            {cuts.length > 1 && (
                <div className="flex flex-row gap-2">
                    {cuts.map((count) => (
                        <button
                            key={count}
                            type="button"
                            aria-pressed={divisions === count}
                            onClick={() => onDivisionsChange(count)}
                            className={cn(
                                "px-4 py-2 rounded-xl border-3 font-semibold transition-all duration-200",
                                divisions === count
                                    ? "bg-primary text-primary-foreground border-primary"
                                    : "bg-background-elevated border-foreground/15 hover:bg-primary/10",
                            )}
                        >
                            {count === 1 ? "Whole" : `${count} parts`}
                        </button>
                    ))}
                </div>
            )}

            {/* an uncut item has exactly one section, which is the whole item —
                there is nothing to select until the customer cuts it */}
            {divisions > 1 && (
                <>
                    {scheme.geometry === "radial" && (
                        <RadialPicker {...shapeProps} />
                    )}
                    {scheme.geometry === "grid" && <GridPicker {...shapeProps} />}
                    {scheme.geometry === "linear" && (
                        <LinearPicker {...shapeProps} />
                    )}
                    {scheme.geometry === "count" && (
                        <CountPicker {...shapeProps} scheme={scheme} />
                    )}
                </>
            )}

            <p className="opacity-70">
                {active == null
                    ? divisions > 1
                        ? "Editing the whole item — tap a section to edit just that part"
                        : "Editing the whole item"
                    : `Editing ${portionLabel(`${active}/${divisions}`, scheme).toLowerCase()}`}
            </p>
        </div>
    );
}
