"use client";

import { Activity } from "iconoir-react";
import { Page } from "@/components/Page";
import { PageHeader } from "@/components/PageHeader";

export default function OverviewPage() {
    return (
        <Page>
            <PageHeader
                title="Developer"
                description="System pulse and entry points into the dev portal surfaces."
                icon={<Activity className="h-8 w-8 sm:h-10 sm:w-10" />}
            />
            <div className="rounded-2xl border border-faintWhite bg-lighterBg p-6 text-sm text-white/60">
                Overview tiles + Notable feed land here in Pass 4.
            </div>
        </Page>
    );
}
