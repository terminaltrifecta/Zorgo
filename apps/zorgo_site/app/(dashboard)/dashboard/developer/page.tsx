"use client";

import { useEffect, useState } from "react";
import { startOfDay, endOfDay } from "date-fns";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useGetSelectedLocation } from "@zorgo/universal/store/LocationStore";
import { AuthStore } from "@zorgo/universal/store/AuthStore";
import { isDeveloperEmail } from "@zorgo/universal/constants";
import { cn } from "@/lib/utils";
import DashboardFilters from "../components/DashboardFilters";
import { DeviceHealthSection } from "./components/DeviceHealthSection";
import { SystemErrorsSection } from "./components/SystemErrorsSection";
import { InventoryInternalsSection } from "./components/InventoryInternalsSection";
import { devShellClass, devSectionClass } from "./devMetricsUi";

export default function DeveloperDashboardPage() {
    const router = useRouter();
    const user = AuthStore((s) => s.user);
    const selectedLocation = useGetSelectedLocation();

    const [startDate, setStartDate] = useState<Date>(() =>
        startOfDay(new Date()),
    );
    const [endDate, setEndDate] = useState<Date>(() => endOfDay(new Date()));

    const isDev = isDeveloperEmail(user?.email ?? null);

    useEffect(() => {
        if (user !== undefined && !isDev) {
            router.replace("/dashboard");
        }
    }, [user, isDev, router]);

    if (user !== undefined && !isDev) {
        return null;
    }

    const franchiseId = selectedLocation?.franchise_id ?? 1;
    const rawLocId = selectedLocation?.location_id;
    const isAllLocations = rawLocId == null || Number(rawLocId) === 0;
    const locationId = isAllLocations ? [] : [Number(rawLocId)];

    return (
        <div
            className={cn(
                "max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col min-h-screen",
                devShellClass,
            )}
        >
            <header className="mb-5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <Link
                        href="/dashboard"
                        className="text-white/75 hover:text-white transition-colors"
                    >
                        ← Overview
                    </Link>
                    <h1 className="text-2xl font-semibold text-white tracking-tight">
                        Developer Metrics
                    </h1>
                </div>
            </header>

            <main className="flex-1 flex flex-col gap-6">
                <div className="sticky top-0 z-10 bg-background py-2 -mx-4 px-4 md:static md:py-0 md:mx-0 md:px-0">
                    <DashboardFilters
                        initialStartDate={startDate}
                        initialEndDate={endDate}
                        onDateRangeChange={(start, end) => {
                            setStartDate(start);
                            setEndDate(end);
                        }}
                    />
                </div>

                <section className="border border-border rounded-lg bg-card p-4 sm:p-5">
                    <h2 className="text-lg font-semibold text-foreground mb-4 tracking-tight">
                        Device Health
                    </h2>
                    <DeviceHealthSection
                        startDate={startDate}
                        endDate={endDate}
                        franchiseId={franchiseId}
                        locationId={locationId}
                    />
                </section>

				<section className="border border-border rounded-lg bg-card p-4 sm:p-5">
					<h2 className="text-lg font-semibold text-foreground mb-4 tracking-tight">
						System Errors
					</h2>
					<SystemErrorsSection
						startDate={startDate}
						endDate={endDate}
						franchiseId={franchiseId}
						locationId={locationId}
					/>
				</section>

				<section className="border border-border rounded-lg bg-card p-4 sm:p-5">
					<h2 className="text-lg font-semibold text-foreground mb-4 tracking-tight">
						Inventory Internals
					</h2>
					<InventoryInternalsSection locationId={locationId} />
				</section>
			</main>
		</div>
	);
                <section className="border border-border rounded-lg bg-card p-4 sm:p-5">
                    <h2 className="text-lg font-semibold text-foreground mb-4 tracking-tight">
                        System Errors
                    </h2>
                    <SystemErrorsSection
                        startDate={startDate}
                        endDate={endDate}
                        franchiseId={franchiseId}
                        locationId={locationId}
                    />
                </section>
            </main>
        </div>
    );
}
