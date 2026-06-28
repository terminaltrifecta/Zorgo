import type { AlertResponsePath } from "@zorgo/universal";
import type { SkillResponseContext } from "../../engine/types";

export async function handleResponse(
	responsePath: AlertResponsePath,
	context: SkillResponseContext,
): Promise<void> {

	const agentTestAnswer = responsePath.find(
		(entry) => entry.pageId === "agent-test",
	);
	const learnMoreAnswer = responsePath.find(
		(entry) => entry.pageId === "learn-more",
	);

	if (
		agentTestAnswer?.value === "learn-more" &&
		learnMoreAnswer?.value === "affirmative"
	) {
		console.log("User wants to learn more about the Zorgo Agent service!!!");
	}

	console.log("User response:", responsePath);
}
