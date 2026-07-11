"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import supabase from "@/lib/supabase";
import {
    scoreToLabel,
    toDisplaySections,
    type DisplaySection,
    type BaseTip,
    type Lead,
} from "@zorgo";
import { valueToColor } from "@zorgo/universal/utils/misc";
import FranchiseSalesStore from "@zorgo/universal/store/FranchiseSalesStore";

// ─── Score Circle ─────────────────────────────────────────────────────────────

function ScoreCircle({ score }: { score: number }) {
    const color = valueToColor(score);
    const label = scoreToLabel(score);
    return (
        <div className="flex flex-col items-center gap-3">
            <div
                className="w-24 h-24 rounded-full flex items-center justify-center border-4 text-3xl font-bold text-white"
                style={{ borderColor: color }}
            >
                <span style={{ color }}>{score}</span>
            </div>
            <span
                className="text-sm font-semibold px-3 py-1 rounded-full border"
                style={{ color, borderColor: color, backgroundColor: `${color}18` }}
            >
                {label}
            </span>
        </div>
    );
}

// ─── Tip Card ─────────────────────────────────────────────────────────────────

function TipCard({ tip }: { tip: BaseTip }) {
    const hasValue = tip.value != null;
    return (
        <div className="rounded-xl bg-darkerBg border border-white/10 p-4 flex flex-col gap-2">
            <div className="flex items-start justify-between gap-2">
                <span className="text-white text-sm font-semibold leading-snug">{tip.title}</span>
                {hasValue && (
                    <span
                        className="text-xs font-bold px-2 py-0.5 rounded-full flex-shrink-0"
                        style={{
                            color: valueToColor(tip.value!),
                            backgroundColor: `${valueToColor(tip.value!)}20`,
                        }}
                    >
                        {tip.value}
                    </span>
                )}
            </div>
            <p className="text-white/60 text-xs leading-relaxed">{tip.body}</p>
        </div>
    );
}

// ─── Section Card ─────────────────────────────────────────────────────────────

function SectionCard({ section }: { section: DisplaySection }) {
    const gridClass =
        section.variant === "tips"
            ? "grid grid-cols-1 sm:grid-cols-2 gap-3"
            : "flex flex-col gap-3";

    return (
        <div className="rounded-2xl bg-lighterBg border border-white/10 p-5 flex flex-col gap-4">
            <h3 className="text-white font-semibold text-base">{section.title}</h3>
            <div className={gridClass}>
                {section.items.map((tip, i) => (
                    <TipCard key={i} tip={tip} />
                ))}
            </div>
        </div>
    );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function LeadDetailPage() {
    const { leadId } = useParams<{ leadId: string }>();
    const router = useRouter();

    const storeLead = FranchiseSalesStore((s) => s.leads[leadId]);
    const [fetchedLead, setFetchedLead] = useState<Lead | null>(null);

    useEffect(() => {
        if (storeLead) return;
        supabase
            .from("leads")
            .select("*")
            .eq("id", leadId)
            .single()
            .then(({ data }) => { if (data) setFetchedLead(data as Lead); });
    }, [leadId, storeLead]);

    const lead = storeLead ?? fetchedLead;

    const backButton = (
        <button
            onClick={() => router.push("/portal/sales")}
            className="flex items-center gap-1.5 text-white/50 hover:text-white transition-colors text-sm"
        >
            <ArrowLeft className="w-4 h-4" />
            Back
        </button>
    );

    if (!lead) {
        return (
            <div className="w-full min-h-screen bg-primaryBg text-white px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-8">
                {backButton}
                <p className="text-white/40 text-sm">Loading…</p>
            </div>
        );
    }

    if (lead.run_status === "queued" || lead.run_status === "processing") {
        return (
            <div className="w-full min-h-screen bg-primaryBg text-white px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-8">
                {backButton}
                <div className="flex flex-col gap-1">
                    <h2 className="text-2xl font-semibold tracking-tight">{lead.name}</h2>
                    <p className="text-white/40 text-sm">{lead.address}</p>
                </div>
                <p className="text-white/40 text-sm">Research in progress — you'll be notified when it's done.</p>
            </div>
        );
    }

    if (lead.run_status === "failed") {
        return (
            <div className="w-full min-h-screen bg-primaryBg text-white px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-8">
                {backButton}
                <div className="flex flex-col gap-1">
                    <h2 className="text-2xl font-semibold tracking-tight">{lead.name}</h2>
                    <p className="text-white/40 text-sm">{lead.address}</p>
                </div>
                <p className="text-red-400 text-sm">Research failed — try again from the search page.</p>
            </div>
        );
    }

    if (!lead.metadata) {
        return (
            <div className="w-full min-h-screen bg-primaryBg text-white px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-8">
                {backButton}
                <p className="text-white/40 text-sm">No data available.</p>
            </div>
        );
    }

    const sections = toDisplaySections(lead.metadata);

    return (
        <div className="w-full min-h-screen bg-primaryBg text-white px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-8">
            {backButton}

            <div className="flex flex-col gap-1">
                <h2 className="text-2xl font-semibold tracking-tight">{lead.name}</h2>
                <p className="text-white/40 text-sm">{lead.address}</p>
            </div>

            {lead.score != null && <ScoreCircle score={lead.score} />}

            <div className="flex flex-col gap-4">
                {sections.map((section) => (
                    <SectionCard key={section.id} section={section} />
                ))}
            </div>
        </div>
    );
}
