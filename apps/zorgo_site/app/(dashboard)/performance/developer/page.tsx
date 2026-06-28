"use client";

import { useEffect, useMemo, useState } from "react";
import { startOfDay, endOfDay } from "date-fns";
import Link from "next/link";
import { useGetSelectedLocation } from "@zorgo/universal/store/LocationStore";
<<<<<<<< HEAD:apps/zorgo_site/app/dev/(portal)/developer/page.tsx
import { API_BASE_URL } from "@zorgo/universal/constants";
========
import { AuthStore } from "@zorgo/universal/store/AuthStore";
import { isDeveloperEmail } from "@zorgo/universal/constants";
>>>>>>>> main:apps/zorgo_site/app/(dashboard)/performance/developer/page.tsx
import type {
	DiagnosticCommandType,
	DiagnosticRunReport,
} from "@zorgo/universal/diagnosticSchemas";
import { cn } from "@/lib/utils";
<<<<<<<< HEAD:apps/zorgo_site/app/dev/(portal)/developer/page.tsx
import supabase from "@/lib/supabase";
import DashboardFilters from "@/app/(dashboard)/dashboard/components/DashboardFilters";
========
import { apiFetch } from "@zorgo/universal/utils/api";
import DashboardFilters from "../components/DashboardFilters";
>>>>>>>> main:apps/zorgo_site/app/(dashboard)/performance/developer/page.tsx
import { DeviceHealthSection } from "./components/DeviceHealthSection";
import { SystemErrorsSection } from "./components/SystemErrorsSection";
import { InventoryInternalsSection } from "./components/InventoryInternalsSection";
import {
	devMutedClass,
	devSectionClass,
	devShellClass,
} from "@/lib/devMetricsUi";
import { Button } from "@/components/ui/button";

type ManagedLocation = {
	location_id: number;
	franchise_id: number;
	name: string;
};

type ManagedDevice = {
	deviceId: number;
	deviceName: string | null;
	active: boolean;
	appSource: string | null;
	homeLocation: ManagedLocation | null;
	accessLocations: ManagedLocation[];
	lastSeen: string | null;
};


export default function DeveloperDashboardPage() {
    const selectedLocation = useGetSelectedLocation();

	const [startDate, setStartDate] = useState<Date>(() =>
		startOfDay(new Date()),
	);
	const [endDate, setEndDate] = useState<Date>(() => endOfDay(new Date()));
	const [devices, setDevices] = useState<ManagedDevice[]>([]);
	const [selectedDeviceId, setSelectedDeviceId] = useState<string>("");
	const [diagnosticsMessage, setDiagnosticsMessage] = useState<string>("");
	const [diagnosticsBusy, setDiagnosticsBusy] = useState(false);
	const [activeRunId, setActiveRunId] = useState<string | null>(null);
	const [activeReport, setActiveReport] = useState<DiagnosticRunReport | null>(null);

	const filteredDevices = useMemo(() => {
		return devices.filter((device) => {
			if ((device.appSource ?? "").toLowerCase() !== "pos") {
				return false;
			}
			if (!selectedLocation?.location_id || Number(selectedLocation.location_id) === 0) {
				return true;
			}
			return device.accessLocations.some(
				(location) => location.location_id === selectedLocation.location_id,
			);
		});
	}, [devices, selectedLocation?.location_id]);

	useEffect(() => {
<<<<<<<< HEAD:apps/zorgo_site/app/dev/(portal)/developer/page.tsx
========
		if (user !== undefined && !isDev) {
            router.replace("/performance");
        }
    }, [user, isDev, router]);

	useEffect(() => {
>>>>>>>> main:apps/zorgo_site/app/(dashboard)/performance/developer/page.tsx
		const loadDevices = async () => {
			try {
				const response = await apiFetch("/device-auth/devices");
				const body = await response.json().catch(() => ({}));
				if (!response.ok) {
					throw new Error(body.error ?? "Failed to load devices");
				}
				setDevices((body.devices ?? []) as ManagedDevice[]);
			} catch (error) {
				setDiagnosticsMessage(
					error instanceof Error ? error.message : "Failed to load POS devices",
				);
			}
		};
		void loadDevices();
	}, []);

	useEffect(() => {
		const firstDevice = filteredDevices[0];
		if (selectedDeviceId || !firstDevice) {
			return;
		}
		setSelectedDeviceId(String(firstDevice.deviceId));
	}, [filteredDevices, selectedDeviceId]);

	useEffect(() => {
		if (!activeRunId) {
			return;
		}
		let cancelled = false;
		const loadReport = async () => {
			try {
				const response = await apiFetch(`/diagnostics/runs/${activeRunId}`);
				const body = await response.json().catch(() => ({}));
				if (!response.ok) {
					throw new Error(body.error ?? "Failed to load diagnostic report");
				}
				if (!cancelled) {
					setActiveReport(body as DiagnosticRunReport);
				}
			} catch (error) {
				if (!cancelled) {
					setDiagnosticsMessage(
						error instanceof Error
							? error.message
							: "Failed to load diagnostic report",
					);
				}
			}
		};

		void loadReport();
		const interval = setInterval(() => {
			void loadReport();
		}, 3000);
		return () => {
			cancelled = true;
			clearInterval(interval);
		};
	}, [activeRunId]);

	const startDiagnostic = async (
		mode: "guided_full" | "single",
		commandType?: DiagnosticCommandType,
	) => {
		if (!selectedDeviceId) {
			setDiagnosticsMessage("Select a POS device first.");
			return;
		}
		setDiagnosticsBusy(true);
		setDiagnosticsMessage("");
		try {
			const response = await apiFetch("/diagnostics/runs", {
				method: "POST",
				body: JSON.stringify({
					deviceId: Number(selectedDeviceId),
					mode,
					commandType,
					existingRunId:
						mode === "single" &&
						activeReport &&
						activeReport.deviceId === Number(selectedDeviceId) &&
						activeReport.status !== "completed"
							? activeReport.runId
							: undefined,
				}),
			});
			const body = await response.json().catch(() => ({}));
			if (!response.ok) {
				throw new Error(body.error ?? "Failed to start diagnostic");
			}
			setActiveRunId(String(body.runId));
		} catch (error) {
			setDiagnosticsMessage(
				error instanceof Error ? error.message : "Failed to start diagnostic",
			);
		} finally {
			setDiagnosticsBusy(false);
		}
	};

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
<<<<<<<< HEAD:apps/zorgo_site/app/dev/(portal)/developer/page.tsx
                        href="/"
========
                        href="/performance"
>>>>>>>> main:apps/zorgo_site/app/(dashboard)/performance/developer/page.tsx
                        className="text-white/75 hover:text-white transition-colors"
                    >
                        ← Sales
                    </Link>
                    <h1 className="text-2xl font-semibold text-white tracking-tight">
                        Developer Metrics
                    </h1>
                </div>
            </header>

            <main className="flex-1 flex flex-col gap-6">
                <div className="sticky top-0 z-10 bg-backgroundBlack py-2 md:static md:py-0">
                    <DashboardFilters
                        initialStartDate={startDate}
                        initialEndDate={endDate}
                        onDateRangeChange={(start, end) => {
                            setStartDate(start);
                            setEndDate(end);
                        }}
                    />
                </div>

                <section className={devSectionClass}>
                    <h2 className="mb-4 text-lg font-semibold tracking-tight text-white">
                        POS Diagnostics
                    </h2>
                    <div className="space-y-4">
                        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
                            <div className="w-full max-w-md">
                                <div className={cn("mb-2 text-sm", devMutedClass)}>Target POS device</div>
                                <select
                                    className="flex h-9 w-full items-center rounded-md border border-white/15 bg-white/[0.04] px-3 py-2 text-sm text-white focus:outline-none"
                                    value={selectedDeviceId}
                                    onChange={(event) => setSelectedDeviceId(event.target.value)}
                                >
                                    <option value="" className="text-black">
                                        Select a POS device
                                    </option>
                                    {filteredDevices.map((device) => (
                                        <option
                                            key={device.deviceId}
                                            value={String(device.deviceId)}
                                            className="text-black"
                                        >
                                            {(device.deviceName || `Device ${device.deviceId}`) +
                                                (device.homeLocation?.name
                                                    ? ` · ${device.homeLocation.name}`
                                                    : "")}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div className="flex flex-wrap gap-2">
                                <Button
                                    disabled={diagnosticsBusy || !selectedDeviceId}
                                    onClick={() => void startDiagnostic("guided_full")}
                                >
                                    Full Diagnostic
                                </Button>
                                <Button
                                    variant="secondary"
                                    disabled={diagnosticsBusy || !selectedDeviceId}
                                    onClick={() =>
                                        void startDiagnostic("single", "send_test_order")
                                    }
                                >
                                    Test Send Order
                                </Button>
                                <Button
                                    variant="secondary"
                                    disabled={diagnosticsBusy || !selectedDeviceId}
                                    onClick={() =>
                                        void startDiagnostic("single", "test_print_order")
                                    }
                                >
                                    Test Print Order
                                </Button>
                                <Button
                                    variant="secondary"
                                    disabled={diagnosticsBusy || !selectedDeviceId}
                                    onClick={() =>
                                        void startDiagnostic("single", "test_reader_connectivity")
                                    }
                                >
                                    Test Reader
                                </Button>
                            </div>
                        </div>

                        {diagnosticsMessage ? (
                            <div className="text-sm text-amber-200">{diagnosticsMessage}</div>
                        ) : null}

                        {activeReport ? (
                            <div className="space-y-3">
                                <div className={cn("flex flex-wrap items-center gap-3 text-sm", devMutedClass)}>
                                    <span>Run: {activeReport.runId}</span>
                                    <span>Status: {activeReport.status}</span>
                                    <span>Grade: {activeReport.overallOutcome}</span>
                                </div>
                                <div className="grid gap-3 md:grid-cols-3">
                                    {activeReport.steps.map((step) => (
                                        <div
                                            key={step.commandId}
                                            className="rounded-lg border border-white/15 bg-white/[0.03] p-3"
                                        >
                                            <div className="text-sm font-medium text-white">
                                                {step.commandType}
                                            </div>
                                            <div className="mt-1 text-xs uppercase tracking-wide text-white/55">
                                                {step.outcome}
                                            </div>
                                            <div className="mt-2 text-sm text-white/75">
                                                {step.summary}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ) : (
                            <div className={cn("text-sm", devMutedClass)}>
                                Choose a POS device and start a diagnostic run.
                            </div>
                        )}
                    </div>
                </section>

                <section className={devSectionClass}>
                    <h2 className="mb-4 text-lg font-semibold tracking-tight text-white">
                        Device Health
                    </h2>
                    <DeviceHealthSection
                        startDate={startDate}
                        endDate={endDate}
                        franchiseId={franchiseId}
                        locationId={locationId}
                    />
                </section>

                <section className={devSectionClass}>
                    <h2 className="mb-4 text-lg font-semibold tracking-tight text-white">
                        System Errors
                    </h2>
                    <SystemErrorsSection
                        startDate={startDate}
                        endDate={endDate}
                        franchiseId={franchiseId}
                        locationId={locationId}
                    />
                </section>

                <section className={devSectionClass}>
                    <h2 className="mb-4 text-lg font-semibold tracking-tight text-white">
                        Inventory Internals
                    </h2>
                    <InventoryInternalsSection locationId={locationId} />
                </section>
            </main>
        </div>
    );
}
