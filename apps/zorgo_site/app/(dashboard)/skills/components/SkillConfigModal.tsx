"use client";

import { useState } from "react";
import { AgentSkillConfigStore, LocationStore, useModalStore } from "@zorgo";
import ModalBase from "@/components/ModalBase";
import { Plus, Trash2 } from "lucide-react";

interface SkillConfigModalProps {
	skillId: string;
	skillName: string;
}

const FIELD =
	"flex-1 rounded-xl bg-primaryBg border-2 border-transparent px-4 py-3 text-white placeholder:text-white/30 outline-none focus:border-faintWhite transition-colors text-sm";

export function SkillConfigModal({ skillId, skillName }: SkillConfigModalProps) {
	const close = useModalStore((state) => state.close);
	const franchiseId = LocationStore((state) => state.franchiseId);
	const updateSkillConfig = AgentSkillConfigStore((state) => state.updateSkillConfig);
	const existingConfig = AgentSkillConfigStore(
		(state) => state.configs.find((c) => c.skill_id === skillId)?.config ?? {},
	);

	const [pairs, setPairs] = useState<{ key: string; value: string }[]>(() =>
		Object.entries(existingConfig).map(([key, value]) => ({
			key,
			value: String(value),
		})),
	);
	const [saving, setSaving] = useState(false);

	const updatePair = (index: number, field: "key" | "value", val: string) => {
		setPairs((prev) => prev.map((p, i) => (i === index ? { ...p, [field]: val } : p)));
	};

	const removePair = (index: number) => {
		setPairs((prev) => prev.filter((_, i) => i !== index));
	};

	const addPair = () => {
		setPairs((prev) => [...prev, { key: "", value: "" }]);
	};

	const handleSave = async () => {
		if (!franchiseId) return;
		const config = Object.fromEntries(
			pairs.filter((p) => p.key.trim() !== "").map((p) => [p.key.trim(), p.value]),
		);
		setSaving(true);
		await updateSkillConfig(franchiseId, skillId, config);
		setSaving(false);
		close();
	};

	const hasEmptyKey = pairs.some((p) => p.key.trim() === "" && p.value !== "");

	return (
		<ModalBase
			title={skillName}
			description="Configure the settings for this skill."
			saveLabel={saving ? "Saving..." : "Save"}
			onSave={handleSave}
			saveDisabled={saving || hasEmptyKey}
		>
			<div className="flex flex-col gap-3 py-6 overflow-y-auto flex-1 min-h-0">
				{pairs.length === 0 ? (
					<p className="text-white/40 text-sm">
						No settings configured. Add a field below.
					</p>
				) : (
					pairs.map((pair, i) => (
						<div key={i} className="flex items-center gap-2">
							<input
								className={FIELD}
								placeholder="key"
								value={pair.key}
								onChange={(e) => updatePair(i, "key", e.target.value)}
							/>
							<input
								className={FIELD}
								placeholder="value"
								value={pair.value}
								onChange={(e) => updatePair(i, "value", e.target.value)}
							/>
							<button
								type="button"
								onClick={() => removePair(i)}
								className="p-2 rounded-xl text-white/40 hover:text-red-400 hover:bg-red-500/10 transition-colors shrink-0"
							>
								<Trash2 className="w-4 h-4" />
							</button>
						</div>
					))
				)}

				<button
					type="button"
					onClick={addPair}
					className="flex items-center gap-2 text-sm text-white/50 hover:text-white transition-colors w-fit mt-1"
				>
					<Plus className="w-4 h-4" />
					Add field
				</button>
			</div>
		</ModalBase>
	);
}
