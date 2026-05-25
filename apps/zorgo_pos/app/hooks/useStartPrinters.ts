import PrinterStore from "@zorgo/native/store/PrinterStore";
import { LocationStore } from "@zorgo/universal/store";
import { useEffect } from "react";

const DISCOVERY_SETTLE_DELAY_MS = 15_000;

export default function useStartPrinters({
    franchiseId,
}: {
    franchiseId: ReturnType<typeof LocationStore.getState>["franchiseId"];
}) {

    useEffect(() => {
        if (!franchiseId) return;

        let cancelled = false;
        let shuttingDownPrinters = false;
        let discoveryDelayTimeout: ReturnType<typeof setTimeout> | null = null;

        const waitForDiscoveryToSettle = () =>
            new Promise<void>((resolve) => {
                discoveryDelayTimeout = setTimeout(() => {
                    discoveryDelayTimeout = null;
                    resolve();
                }, DISCOVERY_SETTLE_DELAY_MS);
            });

        const disconnectPrinters = () => {
            console.log("disconnecting printers");
            if (shuttingDownPrinters) return;
            shuttingDownPrinters = true;
            void PrinterStore.getState().disconnectAllPrinters().finally(() => {
                shuttingDownPrinters = false;
            });
        };

        async function startPrinters() {
            console.log("starting printers");
            const printerStore = PrinterStore.getState();

            await printerStore.initialize(franchiseId);

            if (cancelled) return;

            console.log("waiting for discovery to settle");
            await waitForDiscoveryToSettle();

            if (cancelled) return;

            console.log("connecting printers");
            const printerIds = Array.from(PrinterStore.getState().printers.keys());
            await Promise.allSettled(
                printerIds.map((printerId) =>
                    PrinterStore.getState().connectPrinter(printerId),
                ),
            );
            console.log("printers connected");
        }

        console.log("starting printers");
        void startPrinters().catch(console.error);

        return () => {
            cancelled = true;
            if (discoveryDelayTimeout) {
                clearTimeout(discoveryDelayTimeout);
                discoveryDelayTimeout = null;
            }
            disconnectPrinters();
        };
    }, [franchiseId]);

}