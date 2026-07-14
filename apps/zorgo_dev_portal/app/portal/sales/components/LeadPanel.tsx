"use client";

import Link from "next/link";
import { Xmark } from "iconoir-react";
import { Section } from "@/components/SlideOver";
import FranchiseSalesStore from "@zorgo/universal/store/FranchiseSalesStore";
import { PIPELINE_STAGES, type PipelineStage } from "@zorgo";
import { ScoreCircle } from "./ScoreCircle";
import { EditableCell } from "./EditableCell";

const STAGE_COLORS: Record<PipelineStage, string> = {
    new: "#94a3b8",
    contacted: "#60a5fa",
    demoing: "#f59e0b",
    won: "#4ade80",
    lost: "#f87171",
};

const stageOptions = PIPELINE_STAGES.map((s) => ({
    value: s,
    label: s.charAt(0).toUpperCase() + s.slice(1),
    color: STAGE_COLORS[s],
}));

const SEVERITY_STYLES = {
    high:   "text-red-400 bg-red-400/10",
    medium: "text-amber-400 bg-amber-400/10",
    low:    "text-white/40 bg-white/5",
} as const;

export function LeadPanel({ leadId, onClose }: { leadId: string; onClose: () => void }) {
    const lead = FranchiseSalesStore((s) => s.leads[leadId]);

    if (!lead) return null;

    const hasMetadata = lead.metadata != null;
    const topTalkingPoint = lead.metadata?.talking_points?.[0];
    const topRisk = lead.metadata?.risk?.[0];
    const owner = lead.metadata?.owner;

    return (
        <div className="px-6 py-5 flex flex-col gap-6">
            {/* Header */}
            <div className="flex items-start justify-between gap-4">
                <div className="flex flex-col gap-0.5">
                    <h2 className="text-lg font-semibold text-white leading-snug">{lead.name}</h2>
                    <p className="text-sm text-white/50">{lead.address}</p>
                </div>
                <button
                    onClick={onClose}
                    className="shrink-0 p-1 rounded-lg text-white/40 hover:text-white hover:bg-white/5 transition-colors"
                    aria-label="Close"
                >
                    <Xmark className="w-5 h-5" />
                </button>
            </div>

            {!hasMetadata && (
                <p className="text-white/40 text-sm">Research pending — check back shortly.</p>
            )}

            {/* Score */}
            {lead.score != null && (
                <Section title="Score">
                    <ScoreCircle score={lead.score} />
                </Section>
            )}

            {/* Owner */}
            {(owner?.name || owner?.phone) && (
                <Section title="Owner">
                    <div className="flex flex-col gap-2">
                        {owner.name && (
                            <div className="flex items-center justify-between text-sm">
                                <span className="text-white/40">Name</span>
                                <span className="text-white">{owner.name}</span>
                            </div>
                        )}
                        {owner.phone && (
                            <div className="flex items-center justify-between text-sm">
                                <span className="text-white/40">Phone</span>
                                <span className="text-white">{owner.phone}</span>
                            </div>
                        )}
                    </div>
                </Section>
            )}

            {/* Top talking point */}
            {topTalkingPoint && (
                <Section title="Top Talking Point">
                    <div className="rounded-xl bg-darkerBg border border-white/10 p-4 flex flex-col gap-1.5">
                        <span className="text-sm font-semibold text-white">{topTalkingPoint.title}</span>
                        <p className="text-sm text-white/60">{topTalkingPoint.body}</p>
                    </div>
                </Section>
            )}

            {/* Top risk */}
            {topRisk && (
                <Section title="Top Risk">
                    <div className="rounded-xl bg-darkerBg border border-white/10 p-4 flex flex-col gap-2">
                        <div className="flex items-start justify-between gap-2">
                            <span className="text-sm font-semibold text-white leading-snug">{topRisk.title}</span>
                            <span className={`text-xs font-medium px-2 py-0.5 rounded-full shrink-0 ${SEVERITY_STYLES[topRisk.severity]}`}>
                                {topRisk.severity}
                            </span>
                        </div>
                        <p className="text-sm text-white/60">{topRisk.body}</p>
                    </div>
                </Section>
            )}

            {/* Pipeline stage */}
            <Section title="Stage">
                <EditableCell
                    leadId={leadId}
                    field="pipeline_stage"
                    value={lead.pipeline_stage}
                    editor="listbox"
                    options={stageOptions}
                />
            </Section>

            {/* Open full report */}
            <Link
                href={`/portal/sales/${leadId}`}
                className="w-full rounded-xl bg-white/5 border border-white/10 px-4 py-3 text-sm font-medium text-white hover:bg-white/10 transition-colors text-center"
            >
                Open full report
            </Link>
        </div>
    );
}
