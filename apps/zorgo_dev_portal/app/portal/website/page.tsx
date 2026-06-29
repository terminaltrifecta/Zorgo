"use client";

import { Internet } from "iconoir-react";
import { Page } from "@/components/Page";
import { PageHeader } from "@/components/PageHeader";

export default function WebsitePage() {
    return (
        <Page>
            <PageHeader
                title="Website"
                description="Customer sessions across restaurant ordering sites."
                icon={<Internet className="h-8 w-8 sm:h-10 sm:w-10" />}
            />
            <div className="rounded-2xl border border-faintWhite bg-lighterBg p-6 text-sm text-white/60">
                Session list lands here in Pass 5.
            </div>
        </Page>
    );
}
