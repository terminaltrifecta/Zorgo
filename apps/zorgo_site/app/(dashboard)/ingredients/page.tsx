"use client";

import { useEffect, useMemo, useState } from "react";
import { LocationStore, InventoryStore, supabase } from "@zorgo";
import type { ForecastItem } from "@zorgo/universal/store/InventoryStore";
import { openIngredientModal, openAddIngredientModal } from "@/components/ModalMounter";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { ChartContainer, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";

interface FranchiseIngredient {
	id: number;
	name: string;
	zorgo_ingredient_id: number;
}

const VECTOR_SLOTS = 48;

function vectorToChartData(vector: number[]): { time: string; usage: number }[] {
	return vector.map((val, i) => {
		const hour = Math.floor(i / 2);
		const min = i % 2 === 0 ? "00" : "30";
		return { time: `${hour}:${min}`, usage: Math.round(val * 10) / 10 };
	});
}

const chartConfig: ChartConfig = {
	usage: { label: "Usage (g)", color: "hsl(var(--chart-1))" },
};

export default function IngredientsPage() {
	const franchiseId = LocationStore((s) => s.franchiseId);
	const locations = LocationStore((s) => s.locations);
	const forecast = InventoryStore((s) => s.forecast);
	const analytics = InventoryStore((s) => s.analytics);

	const [ingredients, setIngredients] = useState<FranchiseIngredient[]>([]);
	const [loading, setLoading] = useState(true);
	const [chartLocationId, setChartLocationId] = useState<number | null>(null);

	const realLocations = useMemo(() => locations.filter((l) => l.location_id !== 0), [locations]);

	useEffect(() => {
		if (!franchiseId) return;
		(async () => {
			const { data } = await supabase
				.from("ingredients")
				.select("id, zorgo_ingredient_id, zorgo_ingredients(name)")
				.eq("franchise_id", franchiseId)
				.order("id", { ascending: true });
			if (data) {
				setIngredients(data.map((row: any) => ({
					id: row.id,
					name: row.zorgo_ingredients?.name ?? `Ingredient ${row.id}`,
					zorgo_ingredient_id: row.zorgo_ingredient_id,
				})));
			}
			setLoading(false);
		})();
	}, [franchiseId]);

	useEffect(() => {
		if (realLocations.length > 0 && !chartLocationId) {
			setChartLocationId(realLocations[0].location_id);
		}
	}, [realLocations, chartLocationId]);

	useEffect(() => {
		if (!chartLocationId) return;
		InventoryStore.getState().fetchForecast(chartLocationId);
		InventoryStore.getState().fetchAnalytics(chartLocationId);
	}, [chartLocationId]);

	const ingredientForecasts = useMemo(
		() => forecast.filter((f) => f.referenceType === "ingredient"),
		[forecast],
	);

	const topUsageItems = useMemo(() => {
		if (!analytics?.vectors) return [];
		return ingredientForecasts
			.map((f) => {
				const vec = analytics.vectors[`ingredient:${f.referenceId}`];
				if (!vec) return null;
				const totalUsage = vec.reduce((sum, v) => sum + v, 0);
				return { ...f, totalUsage, vector: vec };
			})
			.filter(Boolean)
			.sort((a, b) => b!.totalUsage - a!.totalUsage)
			.slice(0, 4) as (ForecastItem & { totalUsage: number; vector: number[] })[];
	}, [ingredientForecasts, analytics]);

	if (loading) return <div className="p-8">Loading...</div>;

	return (
		<div className="mx-auto w-full h-full min-h-screen p-8 flex flex-col gap-8">
			<div className="flex justify-between flex-col lg:flex-row gap-4">
				<div className="text-4xl font-black">Manage Ingredients</div>
				<Button
					onClick={() => openAddIngredientModal()}
					className="bg-zirple-200 text-white p-3 rounded-md hover:shadow-md hover:bg-zirple-300 transition"
				>
					<div className="text-lg">Add Ingredient</div>
					<Plus strokeWidth={3} />
				</Button>
			</div>

			{/* At a Glance — usage charts */}
			{realLocations.length > 0 && topUsageItems.length > 0 && (
				<section className="flex flex-col gap-4">
					<div className="flex items-center justify-between">
						<h2 className="text-2xl font-bold">Usage at a Glance</h2>
						<select
							className="rounded-lg border px-3 py-2 text-sm bg-white"
							value={chartLocationId ?? ""}
							onChange={(e) => setChartLocationId(Number(e.target.value))}
						>
							{realLocations.map((loc) => (
								<option key={loc.location_id} value={loc.location_id}>{loc.name}</option>
							))}
						</select>
					</div>
					<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
						{topUsageItems.map((item) => (
							<div key={item.referenceId} className="rounded-xl border p-4 flex flex-col gap-2">
								<div className="flex items-center justify-between">
									<span className="font-semibold text-sm">{item.name}</span>
									<span className="text-xs text-muted-foreground">{Math.round(item.totalUsage)}g/day avg</span>
								</div>
								<ChartContainer config={chartConfig} className="aspect-[3/1] w-full">
									<AreaChart data={vectorToChartData(item.vector)} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
										<CartesianGrid strokeDasharray="3 3" vertical={false} />
										<XAxis dataKey="time" tick={{ fontSize: 10 }} interval={5} />
										<YAxis hide />
										<Tooltip content={<ChartTooltipContent />} />
										<Area type="monotone" dataKey="usage" stroke="var(--color-usage)" fill="var(--color-usage)" fillOpacity={0.15} strokeWidth={1.5} />
									</AreaChart>
								</ChartContainer>
							</div>
						))}
					</div>
				</section>
			)}

			{/* Ingredient cards — franchise-level, no stock data */}
			{ingredients.length === 0 ? (
				<div className="py-12 text-center text-muted-foreground">No ingredients tracked yet.</div>
			) : (
				<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-8 gap-4">
					{ingredients.map((ing) => (
						<Button
							key={ing.id}
							onClick={() => openIngredientModal(ing.id, ing.name)}
							className="bg-gray-100 transition hover:bg-gray-200 flex-col gap-2 py-12 rounded-lg shadow-lg"
						>
							<div className="text-xl text-fontColor font-bold capitalize text-wrap">{ing.name}</div>
						</Button>
					))}
				</div>
			)}
		</div>
	);
}
