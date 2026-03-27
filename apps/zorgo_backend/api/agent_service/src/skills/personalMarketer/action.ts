import type { AlertResponsePath } from "@zorgo/universal";
import type { SkillResponseContext } from "../../engine/types";

// Personal marketer has no user-facing alert, so no handleResponse is needed.
// The action (creating a message blast) is handled directly in onTrigger
// via the triggerWorker, which delegates to the existing messaging pipeline.
