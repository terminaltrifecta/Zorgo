"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft } from "iconoir-react";
import supabase from "@/lib/supabase";
import { toDisplaySections, type Lead } from "@zorgo";
import FranchiseSalesStore from "@zorgo/universal/store/FranchiseSalesStore";
import { ScoreCircle } from "../components/ScoreCircle";
import { SectionCard } from "../components/SectionCard";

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
