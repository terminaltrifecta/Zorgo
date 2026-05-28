"use client";

import { useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { InventoryStore } from "@zorgo";

interface Candidate {
	servingsPerItem: number;
	reasoning?: string;
}

interface Props {
	itemName: string;
	componentId: number;
	currentServings: number;
	onApply: (servingsPerItem: number) => void;
}

export function AIGuessServings({
	itemName,
	componentId,
	currentServings,
	onApply,
}: Props) {
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [candidates, setCandidates] = useState<Candidate[]>([]);
	const [open, setOpen] = useState(false);

	const handleGuess = async () => {
		if (!itemName.trim() || !componentId || busy) return;
		setBusy(true);
		setError(null);
		const res = await InventoryStore.getState().estimateServings({
			itemName: itemName.trim(),
			componentId,
		});
		setBusy(false);
		if (!res.ok || !res.candidates?.length) {
			setError(res.error ?? "No suggestions.");
			return;
		}
		setCandidates(res.candidates);
		setOpen(true);
		const top = res.candidates[0]!;
		onApply(top.servingsPerItem);
	};

	return (
		<div className="flex flex-col items-end gap-1">
			<button
				type="button"
				onClick={handleGuess}
				disabled={busy || !itemName.trim()}
				className="flex items-center gap-1 text-[11px] rounded-md px-2 py-1 bg-violet-500/15 text-violet-300 hover:bg-violet-500/25 disabled:opacity-50 transition-colors"
				title="Ask AI to estimate servings per item"
			>
				{busy ? (
					<Loader2 className="h-3 w-3 animate-spin" />
				) : (
					<Sparkles className="h-3 w-3" />
				)}
				AI guess
			</button>

			{open && candidates.length > 0 && (
				<div className="flex flex-col items-end gap-1">
					{candidates.map((c, i) => {
						const active = currentServings === c.servingsPerItem;
						return (
							<button
								key={`${c.servingsPerItem}-${i}`}
								type="button"
								onClick={() => onApply(c.servingsPerItem)}
								className={`text-[10px] rounded-full px-2 py-0.5 border transition-colors max-w-[220px] text-right ${
									active
										? "bg-violet-500 text-white border-violet-500"
										: "bg-violet-500/10 text-violet-200 border-violet-400/30 hover:bg-violet-500/20"
								}`}
								title={c.reasoning}
							>
								{c.servingsPerItem}× {c.reasoning ? `· ${c.reasoning}` : ""}
							</button>
						);
					})}
				</div>
			)}
			{error && <p className="text-[10px] text-red-400">{error}</p>}
		</div>
	);
}
