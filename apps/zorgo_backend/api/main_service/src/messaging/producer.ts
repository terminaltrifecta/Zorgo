import { createMessageBlastJob as createMessageBlastJobShared } from "@zorgo/backend";
import type { CreateBlastRequest } from "./types";
import { supabase } from "../../lib/clients";
import { getBoss } from "./queue/boss";

export async function createMessageBlastJob(
	franchiseId: number,
	request: CreateBlastRequest,
	requestedByUserId?: string,
) {
	return createMessageBlastJobShared(
		{ supabase, getBoss },
		franchiseId,
		request,
		requestedByUserId,
	);
}
