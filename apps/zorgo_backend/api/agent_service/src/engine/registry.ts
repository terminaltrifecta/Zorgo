import type { SkillDefinition } from "./types";

// Static skill imports — add new skills here.
// This list replaces filesystem discovery so the bundle works after tsup.
import personalMarketer from "../skills/personalMarketer/skill";
import agentTest from "../skills/agentTest/skill";

const SKILL_MODULES: SkillDefinition[] = [personalMarketer, agentTest];

const skills: Map<string, SkillDefinition> = new Map();

export function registerSkill(skill: SkillDefinition): void {
	if (skills.has(skill.skillId)) {
		console.warn(
			`[REGISTRY] Skill "${skill.skillId}" is already registered — overwriting`,
		);
	}
	skills.set(skill.skillId, skill);
	console.log(`[REGISTRY] Registered skill: ${skill.skillId} (v${skill.version})`);
}

export function getSkill(skillId: string): SkillDefinition | undefined {
	return skills.get(skillId);
}

export function getAllSkills(): SkillDefinition[] {
	return Array.from(skills.values());
}

export function getSkillsByEvent(eventName: string): SkillDefinition[] {
	return getAllSkills().filter(
		(skill) => skill.trigger.events?.includes(eventName),
	);
}

export function discoverAndRegisterSkills(): void {
	for (const skill of SKILL_MODULES) {
		if (!skill?.skillId) {
			console.warn("[REGISTRY] Skipping module: no valid SkillDefinition export");
			continue;
		}
		registerSkill(skill);
	}

	console.log(`[REGISTRY] ${skills.size} skill(s) registered`);
}
