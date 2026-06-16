"use client";

import { useState } from "react";
import { Button, Input } from "@headlessui/react";
import { useModalStore } from "@zorgo";
import type { ScalingBehavior } from "@zorgo";
import ModalBase from "@/components/ModalBase";

export interface ScalingBehaviorModalProps {
	behavior: ScalingBehavior | null;
	label: string;
	onSave: (behavior: ScalingBehavior | null) => void;
}

const FIELD =
	"w-full rounded-xl bg-lighterBg border-2 border-transparent px-4 py-3 text-white outline-none focus:border-faintWhite transition-colors";
const HINT = "text-xs text-white/40 mt-1";

export function ScalingBehaviorModal({ behavior, label, onSave }: ScalingBehaviorModalProps) {
	const goBack = useModalStore((state) => state.goBack);

	const [threshold, setThreshold] = useState(behavior?.headcount_threshold ?? 1);
	const [starting, setStarting] = useState(behavior?.starting_amount ?? 1);
	const [interval, setInterval] = useState(behavior?.step_interval ?? 5);
	const [step, setStep] = useState(behavior?.step_size ?? 1);
	const [maximum, setMaximum] = useState(behavior?.maximum?.toString() ?? "");

	const handleSave = () => {
		onSave({
			headcount_threshold: threshold,
			starting_amount: starting,
			step_interval: interval,
			step_size: step,
			maximum: maximum === "" ? null : Number(maximum),
		});
		goBack();
	};

	const handleRemove = () => {
		onSave(null);
		goBack();
	};

	return (
		<ModalBase
			title="Scaling Behavior"
			description={`How "${label}" scales with guest count.`}
			saveLabel="Apply"
			onSave={handleSave}
			onDelete={behavior ? handleRemove : undefined}
		>
			<div className="overflow-y-auto no-scrollbar flex flex-col gap-6 flex-1 pt-4">
				<div className="rounded-xl bg-lighterBg/40 px-4 py-3 text-sm text-white/70 leading-relaxed">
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

				<div className="grid grid-cols-2 gap-4">
					<div>
						<label className="text-sm text-white/60">Headcount Threshold</label>
						<Input
							type="number"
							min={0}
							value={threshold}
							onChange={(e) => setThreshold(Number(e.target.value) || 0)}
							className={FIELD}
						/>
						<p className={HINT}>No amount counted below this guest count.</p>
					</div>

					<div>
						<label className="text-sm text-white/60">Starting Amount</label>
						<Input
							type="number"
							min={0}
							value={starting}
							onChange={(e) => setStarting(Number(e.target.value) || 0)}
							className={FIELD}
						/>
						<p className={HINT}>Amount when threshold is first reached.</p>
					</div>

					<div>
						<label className="text-sm text-white/60">Step Interval</label>
						<Input
							type="number"
							min={1}
							value={interval}
							onChange={(e) => setInterval(Number(e.target.value) || 1)}
							className={FIELD}
						/>
						<p className={HINT}>Guests per additional step.</p>
					</div>

					<div>
						<label className="text-sm text-white/60">Step Size</label>
						<Input
							type="number"
							min={0}
							step={0.5}
							value={step}
							onChange={(e) => setStep(Number(e.target.value) || 0)}
							className={FIELD}
						/>
						<p className={HINT}>Amount added per step interval.</p>
					</div>

					<div className="col-span-2">
						<label className="text-sm text-white/60">
							Maximum <span className="text-white/40">(optional)</span>
						</label>
						<Input
							type="number"
							min={0}
							placeholder="No cap"
							value={maximum}
							onChange={(e) => setMaximum(e.target.value)}
							className={`${FIELD} placeholder:text-white/40`}
						/>
						<p className={HINT}>Leave blank for no limit.</p>
					</div>
				</div>

			</div>
		</ModalBase>
	);
}
