"use client";

import { Tv } from "iconoir-react";
import { Page } from "@/components/Page";
import { PageHeader } from "@/components/PageHeader";

export default function DevicesPage() {
    return (
        <Page>
            <PageHeader
                title="Devices"
                description="POS, kiosk, and KDS devices across all franchises."
                icon={<Tv className="h-8 w-8 sm:h-10 sm:w-10" />}
            />
            <div className="rounded-2xl border border-faintWhite bg-lighterBg p-6 text-sm text-white/60">
                Device fleet grid lands here in Pass 4.
            </div>
        </Page>
    );
}
