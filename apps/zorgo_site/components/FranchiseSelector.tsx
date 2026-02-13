"use client";

import { useEffect, useState } from "react";
import { LocationStore, MenuStore } from "@zorgo";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { Building2 } from "lucide-react";
import { supabase } from "@/lib/supabase";

interface FranchiseSelectorProps {
	isExpanded: boolean;
}

interface FranchiseWithName {
	franchise_id: number;
	name: string;
}

export function FranchiseSelector({ isExpanded }: FranchiseSelectorProps) {
	const franchisesFromStore = LocationStore((state) => state.franchises);
	const franchiseId = LocationStore((state) => state.franchiseId);
	const locations = LocationStore((state) => state.locations);
	const setFranchiseId = LocationStore((state) => state.setFranchiseId);
	const getLocationsByFranchise = LocationStore((state) => state.getLocationsByFranchise);
	const fetchLocations = LocationStore((state) => state.fetchLocations);
	const [franchises, setFranchises] = useState<FranchiseWithName[]>([]);
	const [loading, setLoading] = useState(true);

	// Fetch franchise names from the franchises table
	useEffect(() => {
		async function fetchFranchiseNames() {
			if (!franchisesFromStore || franchisesFromStore.length === 0) {
				setLoading(false);
				return;
			}

			// Get unique franchise IDs
			const franchiseIds = Array.from(new Set(franchisesFromStore.map((f) => f.franchise_id)));

			// #region agent log (debug-session)
			fetch("http://127.0.0.1:7242/ingest/b1e4efb9-6dfb-45b4-ba47-7002b16a06b5", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					sessionId: "debug-session",
					runId: "pre-fix",
					hypothesisId: "H2",
					location: "FranchiseSelector.tsx:fetchFranchiseNames:ids",
					message: "Computed franchiseIds for name lookup",
					data: { franchiseIds, franchiseIdsCount: franchiseIds.length },
					timestamp: Date.now(),
				}),
			}).catch(() => {});
			// #endregion

			if (franchiseIds.length === 0) {
				setLoading(false);
				return;
			}

			try {
				const { data: authUserData, error: authUserError } = await supabase.auth.getUser();
				// #region agent log (debug-session)
				fetch("http://127.0.0.1:7242/ingest/b1e4efb9-6dfb-45b4-ba47-7002b16a06b5", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						sessionId: "debug-session",
						runId: "pre-fix",
						hypothesisId: "H2",
						location: "FranchiseSelector.tsx:fetchFranchiseNames:auth",
						message: "supabase(auth) getUser() result for sidebar client",
						data: {
							hasUser: Boolean(authUserData?.user),
							authUserError: authUserError?.message ?? null,
						},
						timestamp: Date.now(),
					}),
				}).catch(() => {});
				// #endregion

				const { data, error } = await supabase
					.from("franchises")
					.select("franchise_id, name")
					.in("franchise_id", franchiseIds);

				// #region agent log (debug-session)
				fetch("http://127.0.0.1:7242/ingest/b1e4efb9-6dfb-45b4-ba47-7002b16a06b5", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						sessionId: "debug-session",
						runId: "pre-fix",
						hypothesisId: "H2",
						location: "FranchiseSelector.tsx:fetchFranchiseNames:queryResult",
						message: "Franchise name query result",
						data: {
							errorCode: (error as any)?.code ?? null,
							errorMessage: (error as any)?.message ?? null,
							dataCount: Array.isArray(data) ? data.length : null,
						},
						timestamp: Date.now(),
					}),
				}).catch(() => {});
				// #endregion

				if (error) {
					console.error("Error fetching franchise names:", error);
					setLoading(false);
					return;
				}

				if (data) {
					setFranchises(data as FranchiseWithName[]);
				}
			} catch (err) {
				console.error("Error fetching franchise names:", err);
			} finally {
				setLoading(false);
			}
		}

		fetchFranchiseNames();
	}, [franchisesFromStore]);

	// Don't render if no franchises or loading

	if (!franchisesFromStore || franchisesFromStore.length === 0 || loading) {
		console.log("[ERROR] franchisesFromStore", franchisesFromStore);
		console.log("[ERROR] loading", loading);	
		console.log("[ERROR] franchises", franchises);
		return null;
	}

	// Check if locations span multiple franchises
	const uniqueFranchiseIdsInLocations = new Set(
		locations.map((loc) => loc.franchise_id).filter((id) => id !== undefined)
	);
	const showingAllFranchises = uniqueFranchiseIdsInLocations.size > 1;

	// Determine the display value and text
	const selectValue = showingAllFranchises ? "all" : (franchiseId ? franchiseId.toString() : "all");
	const displayText = showingAllFranchises
		? "All Franchises"
		: franchiseId
		? franchises.find((f) => f.franchise_id === franchiseId)?.name || "Select Franchise"
		: "All Franchises";

	return (
		<div className="mt-auto px-3 pb-4 border-t border-gray-100 pt-4">
			<Select
				value={selectValue}
				onValueChange={async (value) => {
					// #region agent log (debug-session)
					fetch("http://127.0.0.1:7242/ingest/b1e4efb9-6dfb-45b4-ba47-7002b16a06b5", {
						method: "POST",
						headers: { "Content-Type": "application/json" },
						body: JSON.stringify({
							sessionId: "debug-session",
							runId: "pre-fix",
							hypothesisId: "H2",
							location: "FranchiseSelector.tsx:onValueChange:entry",
							message: "Franchise selector changed",
							data: {
								value,
								prevLocationFranchiseId: LocationStore.getState().franchiseId ?? null,
								prevMenuFranchiseId: MenuStore.getState().franchiseId ?? null,
							},
							timestamp: Date.now(),
						}),
					}).catch(() => {});
					// #endregion

					if (value === "all") {
						// Set franchiseId to undefined to show all franchises
						LocationStore.setState({ franchiseId: undefined });
						// Fetch all locations across all franchises
						try {
							await fetchLocations();
						} catch (error) {
							console.error("Error fetching all locations:", error);
						}
					} else {
						const newFranchiseId = parseInt(value, 10);
						if (!isNaN(newFranchiseId)) {
							setFranchiseId(newFranchiseId);
							// Refetch locations for the new franchise
							try {
								await getLocationsByFranchise(newFranchiseId);
							} catch (error) {
								console.error("Error fetching locations for franchise:", error);
							}
						}
					}

					// #region agent log (debug-session)
					fetch("http://127.0.0.1:7242/ingest/b1e4efb9-6dfb-45b4-ba47-7002b16a06b5", {
						method: "POST",
						headers: { "Content-Type": "application/json" },
						body: JSON.stringify({
							sessionId: "debug-session",
							runId: "pre-fix",
							hypothesisId: "H2",
							location: "FranchiseSelector.tsx:onValueChange:exit",
							message: "Franchise selector handled change",
							data: {
								nextLocationFranchiseId: LocationStore.getState().franchiseId ?? null,
								nextMenuFranchiseId: MenuStore.getState().franchiseId ?? null,
							},
							timestamp: Date.now(),
						}),
					}).catch(() => {});
					// #endregion
				}}
			>
				<SelectTrigger
					className={`w-full h-9 transition-all ${
						isExpanded ? "opacity-100" : "opacity-0 pointer-events-none"
					}`}
				>
					<div className="flex items-center gap-2 flex-1 min-w-0">
						<Building2 className="h-4 w-4 text-gray-500 flex-shrink-0" />
						<span className="text-sm truncate">{displayText}</span>
					</div>
				</SelectTrigger>
				<SelectContent>
					<SelectItem value="all">All Franchises</SelectItem>
					{franchises.map((franchise) => (
						<SelectItem key={franchise.franchise_id} value={franchise.franchise_id.toString()}>
							{franchise.name}
						</SelectItem>
					))}
				</SelectContent>
			</Select>
		</div>
	);
}

