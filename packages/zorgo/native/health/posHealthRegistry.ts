export type PosTimelineKind = "periodic" | "sync";

export type PosBucketIdleBehavior = "none" | "neutral";

export interface PosHealthCheckCatalogDef {
	label: string;
	severity: "critical" | "warning";
	mode: PosTimelineKind;
	sourceLocation: string;
	countsForLiveness: boolean;
	bucketIdleBehavior?: PosBucketIdleBehavior;
}

export const POS_SOURCE_LOCATIONS = {
	heartbeat: "pos.mount.heartbeat",
	orderSubmitStart: "universal.order_store.createPosOrder:start",
	orderSubmitSuccess: "universal.order_store.createPosOrder:success",
	orderSubmitFailure: "universal.order_store.createPosOrder:failure",
	orderListenerSubscribed: "universal.order_store.orderListener:subscribed",
	orderListenerFailure: "universal.order_store.orderListener:status_failure",
	orderListenerCleanup: "universal.order_store.orderListener:cleanup",
	printerJobStart: "native.printer_store.sendImageToPrinters:start",
	printerJobSuccess: "native.printer_store.sendImageToPrinters:success",
	printerJobFailure: "native.printer_store.sendImageToPrinters:failure",
	printerJobTimeout: "native.printer_store.sendImageToPrinters:timeout",
	printerLastPrintRecorded: "native.printer_store.sendImageToPrinters:outcome",
	drawerOpenStart: "native.printer_store.openRegister:start",
	drawerOpenSuccess: "native.printer_store.openRegister:success",
	drawerOpenFailure: "native.printer_store.openRegister:failure",
	supabaseWriteRecovered: "universal.log_store.pushInteractionQueue:recovered",
	supabaseWriteFailure: "universal.log_store.pushInteractionQueue:failure",
	readerDiscoverStarted: "native.stripe_store.discoverReaders:start",
	readerDiscoverUsbResult: "native.stripe_store.discoverReaders:usb_result",
	readerDiscoverBtResult: "native.stripe_store.discoverReaders:bt_result",
	readerDiscoverCycleFailed: "native.stripe_store.discoverReaders:cycle_failed",
	readerConnectSucceeded: "native.stripe_store.connectToReader:success",
	readerConnectFailed: "native.stripe_store.connectToReader:failure",
	readerDisconnected: "native.stripe_store.onDidDisconnect",
	readerAutoReconnectStarted: "native.stripe_store.onDidStartReaderReconnect",
	readerAutoReconnectSuccess: "native.stripe_store.onDidSucceedReaderReconnect",
	readerReconnectFailed: "native.stripe_store.onDidFailReaderReconnect",
	orderReceived: "pos.mount.orders:received",
	orderRenderReady: "native.receipt.render:ready",
	printQueueCalled: "native.printer_store.printQueue:enqueue",
	printQueueProcessingStarted: "native.printer_store.printQueue:processing_started",
} as const;

export const POS_HEALTH_CHECK_CATALOG = {
	device_verified: {
		label: "Device verified",
		severity: "critical",
		mode: "periodic",
		sourceLocation: POS_SOURCE_LOCATIONS.heartbeat,
		countsForLiveness: true,
	},
	session_authenticated: {
		label: "Session authenticated",
		severity: "critical",
		mode: "periodic",
		sourceLocation: POS_SOURCE_LOCATIONS.heartbeat,
		countsForLiveness: true,
	},
	location_selected: {
		label: "Location selected",
		severity: "critical",
		mode: "periodic",
		sourceLocation: POS_SOURCE_LOCATIONS.heartbeat,
		countsForLiveness: true,
	},
	menu_loaded: {
		label: "Menu loaded",
		severity: "critical",
		mode: "periodic",
		sourceLocation: POS_SOURCE_LOCATIONS.heartbeat,
		countsForLiveness: true,
	},
	categories_loaded: {
		label: "Categories loaded",
		severity: "critical",
		mode: "periodic",
		sourceLocation: POS_SOURCE_LOCATIONS.heartbeat,
		countsForLiveness: true,
	},
	reader_connected: {
		label: "Reader connected",
		severity: "warning",
		mode: "periodic",
		sourceLocation: POS_SOURCE_LOCATIONS.heartbeat,
		countsForLiveness: true,
	},
	order_listener_active: {
		label: "Order listener active",
		severity: "warning",
		mode: "periodic",
		sourceLocation: POS_SOURCE_LOCATIONS.heartbeat,
		countsForLiveness: true,
	},
	printer_connected: {
		label: "Printer connected",
		severity: "warning",
		mode: "periodic",
		sourceLocation: POS_SOURCE_LOCATIONS.heartbeat,
		countsForLiveness: true,
	},
	printer_roundtrip: {
		label: "Printer roundtrip",
		severity: "warning",
		mode: "sync",
		sourceLocation: POS_SOURCE_LOCATIONS.printerJobStart,
		countsForLiveness: false,
		bucketIdleBehavior: "neutral",
	},
	api_reachable: {
		label: "API reachable",
		severity: "critical",
		mode: "sync",
		sourceLocation: POS_SOURCE_LOCATIONS.orderSubmitStart,
		countsForLiveness: false,
		bucketIdleBehavior: "neutral",
	},
	realtime_connected: {
		label: "Realtime connected",
		severity: "warning",
		mode: "sync",
		sourceLocation: POS_SOURCE_LOCATIONS.orderListenerSubscribed,
		countsForLiveness: false,
		bucketIdleBehavior: "neutral",
	},
	supabase_write: {
		label: "Supabase write",
		severity: "critical",
		mode: "sync",
		sourceLocation: POS_SOURCE_LOCATIONS.supabaseWriteFailure,
		countsForLiveness: false,
		bucketIdleBehavior: "neutral",
	},
	drawer_open: {
		label: "Cash drawer open",
		severity: "warning",
		mode: "sync",
		sourceLocation: POS_SOURCE_LOCATIONS.drawerOpenStart,
		countsForLiveness: false,
		bucketIdleBehavior: "neutral",
	},
	order_received: {
		label: "Orders received",
		severity: "warning",
		mode: "sync",
		sourceLocation: POS_SOURCE_LOCATIONS.orderReceived,
		countsForLiveness: false,
		bucketIdleBehavior: "neutral",
	},
	order_render_ready: {
		label: "Order rendered",
		severity: "warning",
		mode: "sync",
		sourceLocation: POS_SOURCE_LOCATIONS.orderRenderReady,
		countsForLiveness: false,
		bucketIdleBehavior: "neutral",
	},
	print_queue_activity: {
		label: "Print queue activity",
		severity: "warning",
		mode: "sync",
		sourceLocation: POS_SOURCE_LOCATIONS.printQueueCalled,
		countsForLiveness: false,
		bucketIdleBehavior: "neutral",
	},
} as const satisfies Record<string, PosHealthCheckCatalogDef>;

export type NativePosCheckKey = keyof typeof POS_HEALTH_CHECK_CATALOG;

export const POS_PERIODIC_CHECK_KEY_LIST = [
	"device_verified",
	"session_authenticated",
	"location_selected",
	"menu_loaded",
	"categories_loaded",
	"reader_connected",
	"order_listener_active",
	"printer_connected",
] as const satisfies readonly NativePosCheckKey[];

export const POS_SYNC_CHECK_KEY_LIST = [
	"printer_roundtrip",
	"api_reachable",
	"realtime_connected",
	"supabase_write",
	"drawer_open",
	"order_received",
	"order_render_ready",
	"print_queue_activity",
] as const satisfies readonly NativePosCheckKey[];

export const KIOSK_PERIODIC_CHECK_KEY_LIST = [
	"device_verified",
	"session_authenticated",
	"location_selected",
	"menu_loaded",
	"categories_loaded",
	"reader_connected",
] as const satisfies readonly NativePosCheckKey[];

export const KDS_PERIODIC_CHECK_KEY_LIST = [
	"device_verified",
	"session_authenticated",
	"location_selected",
	"order_listener_active",
] as const satisfies readonly NativePosCheckKey[];

