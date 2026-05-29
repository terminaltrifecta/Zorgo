"use client";

import { useState } from "react";
import { estimateUnit } from "@zorgo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, Sparkles } from "lucide-react";

interface Candidate {
	unitName: string;
	gramsPerUnit: number;
}

interface Props {
	itemName: string;
	currentUnitName: string;
	currentGrams: string;
	onApply: (unitName: string, gramsPerUnit: number) => void;
	className?: string;
}

const FIELD =
	"rounded-xl bg-lighterBg border-2 border-transparent text-white placeholder:text-white/40 focus:border-faintWhite";

export function AIGuessUnit({
	itemName,
	currentUnitName,
	currentGrams,
	onApply,
	className,
}: Props) {
	const [packaging, setPackaging] = useState("");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [candidates, setCandidates] = useState<Candidate[]>([]);

	const handleGuess = async () => {
		if (!itemName.trim() || !packaging.trim() || busy) return;
		setBusy(true);
		setError(null);
		setCandidates([]);
		const res = await estimateUnit({
			name: itemName.trim(),
			packaging: packaging.trim(),
		});
		setBusy(false);
		if (!res.ok || !res.candidates?.length) {
			setError(res.error ?? "No suggestions.");
			return;
		}
		setCandidates(res.candidates);
		const top = res.candidates[0]!;
		onApply(top.unitName, top.gramsPerUnit);
	};

	return (
		<div
			className={`flex flex-col gap-1.5 rounded-xl border border-violet-500/30 bg-violet-950/30 p-2 ${className ?? ""}`}
		>
			<label className="text-[11px] font-medium text-violet-200 flex items-center gap-1">
				<Sparkles className="h-3 w-3" /> Guess with AI
			</label>
			<div className="flex gap-1.5">
				<Input
					className={`${FIELD} h-8 text-xs`}
					placeholder='Describe packaging (e.g. "case of 24 cans")'
					value={packaging}
					onChange={(e) => setPackaging(e.target.value)}
					onKeyDown={(e) => {
						if (e.key === "Enter") {
							e.preventDefault();
							handleGuess();
						}
					}}
					disabled={busy}
				/>
				<Button
					size="sm"
					type="button"
					className="h-8 px-2 bg-violet-600 text-white hover:bg-violet-500 disabled:opacity-60"
					disabled={busy || !packaging.trim()}
					onClick={handleGuess}
				>
					{busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Guess"}
				</Button>
			</div>
			{candidates.length > 1 && (
				<div className="flex flex-wrap gap-1 pt-0.5">
					{candidates.map((c, i) => {
						const active =
							currentUnitName === c.unitName && currentGrams === String(c.gramsPerUnit);
						return (
							<button
								key={`${c.unitName}-${i}`}
								type="button"
								onClick={() => onApply(c.unitName, c.gramsPerUnit)}
								className={`text-[11px] rounded-full px-2 py-0.5 border transition-colors ${
									active
										? "bg-violet-600 text-white border-violet-600"
										: "bg-lighterBg text-violet-200 border-violet-500/40 hover:bg-violet-950/50"
								}`}
							>
								{c.unitName} · {c.gramsPerUnit}g
							</button>
						);
					})}
				</div>
			)}
			{error && <p className="text-[11px] text-red-400">{error}</p>}
		</div>
	);
}
