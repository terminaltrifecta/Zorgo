import useLogStore from "../../../universal/store/LogStore";
import { buildPosSignal } from "../../utils/posHealthChecks";
import { getPrinterId } from "./routing";
import {
  ensureStarPrinterLibraryAvailable,
  getStarXpandCommandClass,
  withStarPrinter,
} from "./starConnection";
import type { PrintState } from "./types";

// opens the cash register
export async function openRegisterAction(get: () => PrintState): Promise<void> {
  const selectedPrinter = get().getPrintersForRole("register")[0];

  if (!selectedPrinter) throw new Error("No printer selected");
  ensureStarPrinterLibraryAvailable();
  const StarXpandCommandClass = getStarXpandCommandClass();

  const drawerPrinterId = getPrinterId(selectedPrinter);
  void useLogStore.getState().trackHealthSignal(
    buildPosSignal("drawer_open_started", {
      details: { printer_id: drawerPrinterId },
    }),
  );

  try {
    await withStarPrinter(selectedPrinter, async (printer) => {
      const builder = new StarXpandCommandClass.StarXpandCommandBuilder();
      builder.addDocument(
        new StarXpandCommandClass.DocumentBuilder().addDrawer(
          new StarXpandCommandClass.DrawerBuilder().actionOpen(
            new StarXpandCommandClass.Drawer.OpenParameter().setChannel(
              StarXpandCommandClass.Drawer.Channel.No1,
            ),
          ),
        ),
      );
      const commands = await builder.getCommands();
      await printer.print(commands);
    });
    void useLogStore.getState().trackHealthSignal(
      buildPosSignal("drawer_open_succeeded", {
        details: { printer_id: drawerPrinterId },
      }),
    );
  } catch (error) {
    const failureReason =
      error instanceof Error ? error.message : String(error);
    void useLogStore.getState().trackHealthSignal(
      buildPosSignal("drawer_open_failed", {
        failureReason,
        details: { printer_id: drawerPrinterId },
      }),
    );
    throw error;
  }
}
