"use client";

import { useState } from "react";
import { Input } from "@headlessui/react";
import { useModalStore } from "@zorgo";
import type { ScalingBehavior } from "@zorgo";
import ModalBase from "@/components/ModalBase";

export interface ScalingBehaviorModalProps {
	behavior: ScalingBehavior | null;
	label: string;
	measurementType?: "weight" | "count";
	displayUnit?: string;
	servingWeight?: number;
	showScaling?: boolean;
	onSave: (result: {
		behavior: ScalingBehavior | null;
		measurementType?: "weight" | "count";
		displayUnit?: string;
		servingWeight?: number;
	}) => void;
}

const FIELD =
	"w-full rounded-xl bg-lighterBg border-2 border-transparent px-4 py-3 text-white outline-none focus:border-faintWhite transition-colors";
const HINT = "text-xs text-white/40 mt-1";
const SECTION_HEADER = "text-base font-semibold text-white";

function filterNumeric(value: string): string {
	const cleaned = value.replace(/[^0-9.]/g, "");
	const dot = cleaned.indexOf(".");
	return dot === -1 ? cleaned : cleaned.slice(0, dot + 1) + cleaned.slice(dot + 1).replace(/\./g, "");
}

export function ScalingBehaviorModal({ behavior, label, measurementType, displayUnit, servingWeight, showScaling = true, onSave }: ScalingBehaviorModalProps) {
	const goBack = useModalStore((state) => state.goBack);

	const [threshold, setThreshold] = useState(String(behavior?.headcount_threshold ?? 1));
	const [starting, setStarting] = useState(String(behavior?.starting_amount ?? 1));
	const [interval, setInterval] = useState(String(behavior?.step_interval ?? 5));
	const [step, setStep] = useState(String(behavior?.step_size ?? 1));
	const [maximum, setMaximum] = useState(behavior?.maximum?.toString() ?? "");

	const [enableScaling, setEnableScaling] = useState(behavior !== null);

	const showMeasurement = measurementType !== undefined;
	const [measuredByWeight, setMeasuredByWeight] = useState(measurementType === "weight");
	const [unitLabel, setUnitLabel] = useState(displayUnit ?? "");
	const [weightInput, setWeightInput] = useState(servingWeight?.toString() ?? "");

	const buildMeasurementResult = () =>
		showMeasurement
			? {
					measurementType: measuredByWeight ? ("weight" as const) : ("count" as const),
					displayUnit: unitLabel,
					servingWeight: measuredByWeight && weightInput !== "" ? Number(weightInput) : undefined,
			  }
			: {};

	const handleSave = () => {
		onSave({
			behavior: showScaling && enableScaling
				? {
						headcount_threshold: parseFloat(threshold) || 0,
						starting_amount: parseFloat(starting) || 0,
						step_interval: parseFloat(interval) || 1,
						step_size: parseFloat(step) || 0,
						maximum: maximum === "" ? null : parseFloat(maximum),
					}
				: null,
			...buildMeasurementResult(),
		});
		goBack();
	};

	return (
		<ModalBase
			title="Component Settings"
			description={`How "${label}" is measured and scaled.`}
			saveLabel="Apply"
			onSave={handleSave}
		>
			<div className="overflow-y-auto no-scrollbar flex flex-col gap-8 flex-1 pt-4">
				{/* Measurement section */}
				{showMeasurement && (
					<div className="flex flex-col gap-4">
						<div className="flex items-center justify-between">
							<div className={SECTION_HEADER}>Measurement</div>
							<label className="flex items-center gap-2 cursor-pointer select-none">
								<input
									type="checkbox"
									checked={measuredByWeight}
									onChange={(e) => setMeasuredByWeight(e.target.checked)}
									className="w-4 h-4 accent-white rounded cursor-pointer"
								/>
								<span className="text-sm text-white/60">Measure by weight</span>
							</label>
						</div>

						{measuredByWeight ? (
							<div>
								<label className="text-sm text-white/60">
									Weight per serving <span className="text-white/40">(oz)</span>
								</label>
								<Input
									type="text"
									inputMode="decimal"
									placeholder="e.g. 4"
									value={weightInput}
									onChange={(e) => setWeightInput(filterNumeric(e.target.value))}
									className={`${FIELD} placeholder:text-white/30`}
								/>
								<p className={HINT}>How many ounces one serving of this component weighs.</p>
							</div>
						) : (
							<div>
								<label className="text-sm text-white/60">Unit label</label>
								<Input
									type="text"
									placeholder="servings"
									value={unitLabel}
									onChange={(e) => setUnitLabel(e.target.value)}
									className={`${FIELD} placeholder:text-white/30`}
								/>
								<p className={HINT}>Shown next to the count (e.g. "scoops", "cups").</p>
							</div>
						)}
					</div>
				)}

				{/* Scaling section */}
				{showScaling && <div className="flex flex-col gap-4">
					<div className="flex items-center justify-between">
						<div className={SECTION_HEADER}>Scaling Behavior</div>
						<label className="flex items-center gap-2 cursor-pointer select-none">
							<input
								type="checkbox"
								checked={enableScaling}
								onChange={(e) => setEnableScaling(e.target.checked)}
								className="w-4 h-4 accent-white rounded cursor-pointer"
							/>
							<span className="text-sm text-white/60">Enable</span>
						</label>
					</div>

					<div className={`rounded-xl bg-lighterBg/40 px-4 py-3 text-sm leading-relaxed transition-opacity ${enableScaling ? "text-white/70" : "opacity-40"}`}>
						At{" "}
						<span className="text-white font-semibold">{threshold}</span> guests: start with{" "}
						<span className="text-white font-semibold">{starting}</span>. Every{" "}
						<span className="text-white font-semibold">{interval}</span> additional guests
						add <span className="text-white font-semibold">{step}</span>.
						{maximum !== "" ? (
							<> Cap at <span className="text-white font-semibold">{maximum}</span>.</>
						) : (
							<> No cap.</>
						)}
					</div>

					<div className={`grid grid-cols-2 gap-4 transition-opacity ${enableScaling ? "" : "opacity-40 pointer-events-none"}`}>
						<div>
							<label className="text-sm text-white/60">Headcount Threshold</label>
							<Input
								type="text"
								inputMode="decimal"
								value={threshold}
								onChange={(e) => setThreshold(filterNumeric(e.target.value))}
								className={FIELD}
							/>
							<p className={HINT}>No amount counted below this guest count.</p>
						</div>

						<div>
							<label className="text-sm text-white/60">Starting Amount</label>
							<Input
								type="text"
								inputMode="decimal"
								value={starting}
								onChange={(e) => setStarting(filterNumeric(e.target.value))}
								className={FIELD}
							/>
							<p className={HINT}>Amount when threshold is first reached.</p>
						</div>

						<div>
							<label className="text-sm text-white/60">Step Interval</label>
							<Input
								type="text"
								inputMode="decimal"
								value={interval}
								onChange={(e) => setInterval(filterNumeric(e.target.value))}
								className={FIELD}
							/>
							<p className={HINT}>Guests per additional step.</p>
						</div>

						<div>
							<label className="text-sm text-white/60">Step Size</label>
							<Input
								type="text"
								inputMode="decimal"
								value={step}
								onChange={(e) => setStep(filterNumeric(e.target.value))}
								className={FIELD}
							/>
							<p className={HINT}>Amount added per step interval.</p>
						</div>

						<div className="col-span-2">
							<label className="text-sm text-white/60">
								Maximum <span className="text-white/40">(optional)</span>
							</label>
							<Input
								type="text"
								inputMode="decimal"
								placeholder="No cap"
								value={maximum}
								onChange={(e) => setMaximum(filterNumeric(e.target.value))}
								className={`${FIELD} placeholder:text-white/40`}
							/>
							<p className={HINT}>Leave blank for no limit.</p>
						</div>
					</div>
				</div>}
			</div>
		</ModalBase>
	);
}
