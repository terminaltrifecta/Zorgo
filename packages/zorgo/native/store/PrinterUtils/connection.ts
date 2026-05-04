
import { upsertCollectionEntry, createEntryFromDevice } from "./storeUtils";
import type {
  Printer,
  PrintState,
  SetPrintState,
} from "./types";



// connecting a printer doesnt do anything with
// either of the sdks, rather it tells the sdks
// which objects it can perform an action on
export function connectAllPrinters(get: () => PrintState, set: SetPrintState) {

  get().printers.forEach((printer) => {

    set({
      printers: [...get().printers,

      {
        ...printer,
        PrinterConfig: {
          ...printer.PrinterConfig,
          connected: true
        }
      } as Printer



      ],
    })
  })
}



export function connectById(printerId: string, set: SetPrintState, get: () => PrintState) {


}

export function disconnectById(printerId: string, set: SetPrintState, get: () => PrintState) {


}
