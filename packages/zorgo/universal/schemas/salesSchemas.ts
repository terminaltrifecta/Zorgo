import { z } from "zod";
import { PIPELINE_STAGES } from "../lib/sales/salesUtils";

export const leadPatchSchema = z.object({
	pipeline_stage: z.enum(PIPELINE_STAGES).optional(),
	assigned_rep: z.string().uuid().nullable().optional(),
});
