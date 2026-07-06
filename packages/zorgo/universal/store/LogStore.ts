// ponytail: deprecated — interactions system being replaced by POST /events. Delete this file once all track() callers are migrated to createLog(). See docs/Logging.md.

import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { supabase } from "../utils/supabase";
import {
	Interaction,
	InteractionSchema,
	InteractionMetadata,
	InteractionSignature,
} from "../schemas";
import { interactionEvents, type InteractionEventName } from "../interactionEvents";
import { z } from "zod";

type TrackContent<E extends string> = E extends InteractionEventName
	? z.input<(typeof interactionEvents)[E]>
	: Record<string, unknown>;

const FLUSH_INTERVAL_MS = 5_000;

async function updateDevicesLastSeen(deviceIds: string[]) {
	if (deviceIds.length === 0) return;
	const { error } = await supabase
		.from("devices")
		.update({ last_seen: new Date().toISOString() })
		.in("device_id", deviceIds);
	if (error) console.error("[LogStore] last_seen update failed:", error.message);
}

interface LogState {
	trackingQueue: Interaction[];
	interactionMetadata?: InteractionMetadata;
	interactionSignature?: InteractionSignature;
	flushInterval: ReturnType<typeof setInterval> | null;
	lastInteractionFlushFailed: boolean;

	setMetadata: (metadata: InteractionMetadata) => void;
	setSignature: (signature: InteractionSignature) => void;

	// ponytail: delete when all callers migrated to createLog() + POST /events. See docs/Logging.md.
	track: <E extends string>(eventName: E, content: TrackContent<E>) => void;
	// ponytail: delete when all callers migrated to createLog() + POST /events. See docs/Logging.md.
	pushInteractionQueue: () => Promise<void>;
	flushNow: () => void;
	initialize: () => () => void;
}

const useLogStore = create<LogState>()(
	devtools(
		(set, get) => ({
			trackingQueue: [],
			flushInterval: null,
			lastInteractionFlushFailed: false,

			setMetadata: (metadata) => set({ interactionMetadata: metadata }),
			setSignature: (signature) => set({ interactionSignature: signature }),

			track: <E extends string>(eventName: E, content: TrackContent<E>) => {
				const { interactionSignature, interactionMetadata } = get();
				if (!interactionSignature || !interactionMetadata) return;
				if (!(eventName in interactionEvents)) return;

				const schema = interactionEvents[eventName as InteractionEventName];
				const result = schema.safeParse(content);
				if (!result.success) {
					console.error(`[LogStore] Invalid content for "${eventName}":`, result.error.issues);
					return;
				}

				const interaction = InteractionSchema.parse({
					event_name: eventName,
					timestamp: new Date().toISOString(),
					...interactionSignature,
					properties: {
						metadata: interactionMetadata,
						content: result.data,
					},
				});

				set((state) => ({ trackingQueue: [...state.trackingQueue, interaction] }));
			},

			pushInteractionQueue: async () => {
				const { trackingQueue } = get();
				if (trackingQueue.length === 0) return;

				const batch = [...trackingQueue];
				set({ trackingQueue: [] });

				// @deprecated — interactions insert disabled; migrate callers to createLog() + POST /events.
				// const { error: insertError } = await supabase.from("interactions").insert(batch);
				//
				// if (insertError) {
				// 	console.error("[LogStore] pushInteractionQueue failed:", insertError.message);
				// 	set((state) => ({
				// 		trackingQueue: [...batch, ...state.trackingQueue],
				// 		lastInteractionFlushFailed: true,
				// 	}));
				// 	return;
				// }
				//
				// const deviceIds = Array.from(
				// 	new Set(batch.map((i) => i.device_id).filter((id): id is string => Boolean(id))),
				// );
				// await updateDevicesLastSeen(deviceIds);
				//
				// if (get().lastInteractionFlushFailed) set({ lastInteractionFlushFailed: false });
			},

			flushNow: () => { void get().pushInteractionQueue(); },

			initialize: () => {
				const existing = get().flushInterval;
				if (existing) clearInterval(existing);
				const flushInterval = setInterval(() => void get().pushInteractionQueue(), FLUSH_INTERVAL_MS);
				set({ flushInterval });
				return () => {
					const interval = get().flushInterval;
					if (interval) { clearInterval(interval); set({ flushInterval: null }); }
					void get().pushInteractionQueue();
				};
			},
		}),
		{ name: "LogStore" },
	),
);

export default useLogStore;
