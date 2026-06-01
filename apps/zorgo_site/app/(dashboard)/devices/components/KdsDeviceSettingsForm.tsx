"use client";

import { useEffect, useState } from "react";
import { MenuStore } from "@zorgo";
import type { KdsDeviceSettings } from "@zorgo/universal/schemas/deviceSettingsSchemas";
import { formatValidationError } from "@zorgo/universal/utils/deviceSettingsUtils";
import ToggleRow from "@/components/ToggleRow";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";

interface KdsDeviceSettingsFormProps {
	draft: KdsDeviceSettings;
	onChange: (next: KdsDeviceSettings) => void;
	error?: string | null;
	showDirtyHint?: boolean;
	dirty?: boolean;
}

const emptyCategoryFilter = () => ({
	includeCategoryIds: [] as number[],
	excludeCategoryIds: [] as number[],
});

const PRINT_SIZE_MIN = 8;
const PRINT_SIZE_MAX = 24;

function PrintSizeInput({
	value,
	onChange,
}: {
	value: number;
	onChange: (printSize: number) => void;
}) {
	const [text, setText] = useState(String(value));

	useEffect(() => {
		setText(String(value));
	}, [value]);

	const outOfRange =
		text !== "" &&
		!Number.isNaN(parseInt(text, 10)) &&
		(parseInt(text, 10) < PRINT_SIZE_MIN || parseInt(text, 10) > PRINT_SIZE_MAX);

	return (
		<div className="flex flex-col items-end gap-1">
			<input
				type="text"
				inputMode="numeric"
				pattern="[0-9]*"
				value={text}
				onChange={(e) => {
					const raw = e.target.value;
					if (!/^\d*$/.test(raw)) return;
					setText(raw);
					if (raw === "") return;
					const n = parseInt(raw, 10);
					if (!Number.isNaN(n)) onChange(n);
				}}
				onBlur={() => {
					if (text === "") {
						setText(String(value));
						return;
					}
					const n = parseInt(text, 10);
					if (Number.isNaN(n)) {
						setText(String(value));
					}
				}}
				className={[
					"w-20 rounded-xl bg-lighterBg border px-3 py-2 text-center text-sm font-semibold text-white tabular-nums outline-none focus:border-faintWhite",
					outOfRange ? "border-red-400/60" : "border-white/10",
				].join(" ")}
				aria-invalid={outOfRange}
			/>
			<span className="text-xs text-white/40">
				{outOfRange
					? `Must be ${PRINT_SIZE_MIN}–${PRINT_SIZE_MAX}`
					: `${PRINT_SIZE_MIN}–${PRINT_SIZE_MAX}`}
			</span>
		</div>
	);
}

export default function KdsDeviceSettingsForm({
	draft,
	onChange,
	error,
	showDirtyHint,
	dirty,
}: KdsDeviceSettingsFormProps) {
	const franchiseId = MenuStore((s) => s.franchiseId);
	const categories = MenuStore((s) => s.categories).filter((c) => c.category_id > 0);
	const [activeMode, setActiveMode] = useState<"include" | "exclude">("include");

	useEffect(() => {
		if (franchiseId) {
			MenuStore.getState().setFranchiseId(franchiseId);
			MenuStore.getState().start();
		}
	}, [franchiseId]);

	const { printing, sounds, display } = draft;
	const filter = draft.categoryFilter ?? emptyCategoryFilter();
	const selectedSet = new Set(
		activeMode === "include" ? filter.includeCategoryIds : filter.excludeCategoryIds,
	);

	const toggleCategory = (categoryId: number) => {
		const key =
			activeMode === "include" ? "includeCategoryIds" : "excludeCategoryIds";
		const current = filter[key];
		const next = current.includes(categoryId)
			? current.filter((id) => id !== categoryId)
			: [...current, categoryId];
		onChange({
			...draft,
			categoryFilter: { ...filter, [key]: next },
		});
	};

	const categoryName = (id: number) =>
		categories.find((c) => c.category_id === id)?.name ?? `Category ${id}`;

	return (
		<div className="flex flex-col gap-6">
			{showDirtyHint && dirty ? (
				<div className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
					You have unsaved changes.
				</div>
			) : null}

			{error ? (
				<div className="rounded-xl border border-red-400/40 bg-red-500/10 px-4 py-3 text-sm text-red-100">
					{formatValidationError(error)}
				</div>
			) : null}

			<section className="flex flex-col gap-5 rounded-2xl border border-white/10 bg-darkerBg/40 p-6 sm:p-8">
				<div>
					<h2 className="text-xl font-semibold tracking-tight">Printing</h2>
					<p className="mt-1 text-sm text-white/50">
						Remote print behavior for this kitchen display.
					</p>
				</div>
				<ToggleRow
					label="Auto print new tickets"
					checked={printing.autoPrint}
					onChange={(autoPrint) =>
						onChange({ ...draft, printing: { ...printing, autoPrint } })
					}
				/>
				<div className="flex items-center justify-between gap-4">
					<span className="text-sm font-medium text-white/60">Print size</span>
					<PrintSizeInput
						value={printing.printSize}
						onChange={(printSize) =>
							onChange({
								...draft,
								printing: { ...printing, printSize },
							})
						}
					/>
				</div>
				<div className="flex items-center justify-between gap-4">
					<span className="text-sm font-medium text-white/60">Default printer</span>
					<Select
						value={String(printing.printerIndex)}
						onValueChange={(v) =>
							onChange({
								...draft,
								printing: { ...printing, printerIndex: Number(v) },
							})
						}
					>
						<SelectTrigger className="w-36 h-10 rounded-xl border-faintWhite bg-lighterBg text-white">
							<SelectValue />
						</SelectTrigger>
						<SelectContent className="border-faintWhite bg-darkerBg text-white">
							{[0, 1, 2].map((i) => (
								<SelectItem key={i} value={String(i)}>
									Printer {i + 1}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
				</div>
			</section>

			<section className="flex flex-col gap-5 rounded-2xl border border-white/10 bg-darkerBg/40 p-6 sm:p-8">
				<div>
					<h2 className="text-xl font-semibold tracking-tight">Category filter</h2>
					<p className="mt-1 text-sm text-white/50">
						Include and exclude lists are saved separately. Switch tabs to edit each
						list, then save once.
					</p>
				</div>

				<div className="flex gap-2">
					{(["include", "exclude"] as const).map((mode) => {
						const count =
							mode === "include"
								? filter.includeCategoryIds.length
								: filter.excludeCategoryIds.length;
						return (
							<button
								key={mode}
								type="button"
								onClick={() => setActiveMode(mode)}
								className={[
									"rounded-full px-4 py-2 text-sm font-medium capitalize transition",
									activeMode === mode
										? "bg-white text-primaryBg"
										: "border border-faintWhite text-white/60 hover:text-white",
								].join(" ")}
							>
								{mode}
								{count > 0 ? ` (${count})` : ""}
							</button>
						);
					})}
				</div>

				<div className="flex flex-wrap gap-2">
					{categories.length === 0 ? (
						<p className="text-sm text-white/45">No categories loaded for this franchise.</p>
					) : (
						categories.map((category) => {
							const selected = selectedSet.has(category.category_id);
							const inOtherList =
								activeMode === "include"
									? filter.excludeCategoryIds.includes(category.category_id)
									: filter.includeCategoryIds.includes(category.category_id);
							return (
								<button
									key={category.category_id}
									type="button"
									onClick={() => toggleCategory(category.category_id)}
									className={[
										"rounded-full px-3 py-1.5 text-sm transition border",
										selected
											? "bg-white/15 border-white/40 text-white"
											: inOtherList
												? "border-faintWhite/30 text-white/35"
												: "border-faintWhite/50 text-white/55 hover:border-faintWhite hover:text-white/80",
									].join(" ")}
								>
									{category.name}
									{inOtherList && !selected ? " · other list" : ""}
								</button>
							);
						})
					)}
				</div>

				{filter.includeCategoryIds.length === 0 &&
				filter.excludeCategoryIds.length === 0 ? (
					<p className="text-sm text-white/40">No filter applied — all categories show.</p>
				) : (
					<div className="flex flex-col gap-1 text-sm text-white/40">
						{filter.includeCategoryIds.length > 0 ? (
							<p>
								Include:{" "}
								{filter.includeCategoryIds.map(categoryName).join(", ")}
							</p>
						) : null}
						{filter.excludeCategoryIds.length > 0 ? (
							<p>
								Exclude:{" "}
								{filter.excludeCategoryIds.map(categoryName).join(", ")}
							</p>
						) : null}
					</div>
				)}
			</section>

			<section className="flex flex-col gap-5 rounded-2xl border border-white/10 bg-darkerBg/40 p-6 sm:p-8">
				<div>
					<h2 className="text-xl font-semibold tracking-tight">Display</h2>
					<p className="mt-1 text-sm text-white/50">
						Layout for order cards on this kitchen display.
					</p>
				</div>
				<ToggleRow
					label="Two-row layout"
					checked={display.twoRowLayout}
					onChange={(twoRowLayout) =>
						onChange({ ...draft, display: { ...display, twoRowLayout } })
					}
				/>
			</section>

			<section className="flex flex-col gap-5 rounded-2xl border border-white/10 bg-darkerBg/40 p-6 sm:p-8">
				<div>
					<h2 className="text-xl font-semibold tracking-tight">Sounds</h2>
					<p className="mt-1 text-sm text-white/50">
						Chime audio is built into the display app; these settings control when it
						plays and how loud.
					</p>
				</div>
				<ToggleRow
					label="Order chime"
					checked={sounds.orderChimeEnabled}
					onChange={(orderChimeEnabled) =>
						onChange({ ...draft, sounds: { ...sounds, orderChimeEnabled } })
					}
				/>
				<ToggleRow
					label="Change-made chime"
					checked={sounds.changeMadeChimeEnabled}
					onChange={(changeMadeChimeEnabled) =>
						onChange({ ...draft, sounds: { ...sounds, changeMadeChimeEnabled } })
					}
				/>
				<div className="flex items-center justify-between gap-4">
					<span className="text-sm font-medium text-white/60">Volume</span>
					<div className="flex items-center gap-3">
						<input
							type="range"
							min={0}
							max={100}
							value={sounds.volume}
							onChange={(e) =>
								onChange({
									...draft,
									sounds: { ...sounds, volume: parseInt(e.target.value, 10) },
								})
							}
							className="w-36 accent-white"
						/>
						<span className="w-10 text-right text-sm font-semibold tabular-nums text-white/70">
							{sounds.volume}%
						</span>
					</div>
				</div>
			</section>
		</div>
	);
}
