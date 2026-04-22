import {
	createMessageBlastJob as createMessageBlastJobShared,
	getBoss,
	type CreateBlastRequest,
} from "@zorgo/backend/messaging";
import { supabase } from "../../lib/clients";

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
