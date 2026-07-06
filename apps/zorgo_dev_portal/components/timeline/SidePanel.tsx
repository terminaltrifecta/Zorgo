"use client";

import { Dialog, DialogPanel, Transition, TransitionChild } from "@headlessui/react";
import { Fragment, useEffect, useState } from "react";
import { Xmark } from "iconoir-react";
import Link from "next/link";
import type { EventRow } from "@/lib/events";
import { PayloadView, formatAbsolute } from "./PayloadView";
import { ContextRow } from "./ContextRow";
import { Fold } from "./Fold";
import { SourcePill } from "./SourcePill";
import type { Severity } from "@/lib/events";
import { SEVERITY_BG } from "./SeverityBar";

const DOT_BG = SEVERITY_BG;

type Props = {
    event: EventRow | null;
    onClose: () => void;
};

export function SidePanel({ event, onClose }: Props) {
    // Retain the last-shown event during the close transition so the panel
    // body doesn't blank out mid-slide.
    const [active, setActive] = useState<EventRow | null>(event);
    useEffect(() => {
        if (event) setActive(event);
    }, [event]);

    return (
        <Transition show={event != null} as={Fragment}>
            <Dialog onClose={onClose} className="relative z-50">
                <TransitionChild
                    as={Fragment}
                    enter="ease-out duration-250"
                    enterFrom="translate-x-full"
                    enterTo="translate-x-0"
                    leave="ease-in duration-200"
                    leaveFrom="translate-x-0"
                    leaveTo="translate-x-full"
                >
                    <DialogPanel className="fixed inset-y-0 right-0 w-full max-w-[480px] overflow-y-auto border-l border-faintWhite bg-primaryBg shadow-[-12px_0_32px_-12px_rgba(0,0,0,0.6)]">
                        {active ? <PanelBody event={active} onClose={onClose} /> : null}
                    </DialogPanel>
                </TransitionChild>
            </Dialog>
        </Transition>
    );
}

function PanelBody({ event, onClose }: { event: EventRow; onClose: () => void }) {
    return (
        <div className="flex flex-col">
            {/* header */}
            <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-faintWhite bg-lighterBg px-5 py-4">
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <h2 className="flex items-center gap-2 break-words font-mono text-base text-white">
                        <span
                            className={`inline-block h-2 w-2 shrink-0 rounded-full ${DOT_BG[event.severity]}`}
                            aria-label={event.severity}
                        />
                        {event.event_name}
                    </h2>
                    <div className="flex items-center gap-2 text-xs text-white/60">
                        <SourcePill source={event.source} />
                        <span title={formatAbsolute(new Date(event.created_at))}>
                            {formatAbsolute(new Date(event.created_at))}
                        </span>
                        <span className="text-white/30">#{event.id}</span>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={onClose}
                    className="rounded-full p-1 text-white/40 transition-colors hover:bg-white/10 hover:text-white"
                    aria-label="Close panel"
                >
                    <Xmark className="h-4 w-4" />
                </button>
            </div>

            {/* body */}
            <div className="flex flex-col gap-6 px-5 py-5">
                <Section title="Payload">
                    <PayloadView value={event.payload} />
                </Section>

                <Section title="Context">
                    <ContextRow event={event} />
                </Section>

                {event.request_id ? (
                    <Fold title="Trace" count={undefined}>
                        <Link
                            href={`/portal/trace/${event.request_id}`}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-faintWhite/30 px-3 py-2 text-xs text-white/60 transition-colors hover:border-white/20 hover:text-white"
                        >
                            View full trace →
                        </Link>
                    </Fold>
                ) : null}

                {event.stack_trace ? (
                    <Fold title="Stack trace" defaultOpen={event.severity === "error"}>
                        <pre className="whitespace-pre-wrap rounded-lg border border-faintWhite/30 bg-darkerBg p-3 font-mono text-xs leading-relaxed text-white/80">
                            {event.stack_trace}
                        </pre>
                    </Fold>
                ) : null}

                <Fold title="Raw JSON">
                    <pre className="whitespace-pre-wrap rounded-lg border border-faintWhite/30 bg-darkerBg p-3 font-mono text-xs leading-relaxed text-white/70">
                        {JSON.stringify(event, null, 2)}
                    </pre>
                </Fold>
            </div>
        </div>
    );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
    return (
        <div className="flex flex-col gap-3">
            <h3 className="text-xs uppercase tracking-wide text-white/40">{title}</h3>
            {children}
        </div>
    );
}
