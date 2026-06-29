"use client";

import { Server } from "iconoir-react";
import { Page } from "@/components/Page";
import { PageHeader } from "@/components/PageHeader";

export default function BackendPage() {
    return (
        <Page>
            <PageHeader
                title="Backend"
                description="Gateway, main service, agents, and background workers."
                icon={<Server className="h-8 w-8 sm:h-10 sm:w-10" />}
            />
            <div className="rounded-2xl border border-faintWhite bg-lighterBg p-6 text-sm text-white/60">
                Service cards land here in Pass 5.
            </div>
        </Page>
    );
}
