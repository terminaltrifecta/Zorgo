import { PrintJob } from "../../../universal/interfaces";
import { Order, DrawerReportData, ReceiptStyle } from "../../../universal/interfaces";
type JobListener = (job: PrintJob) => void;
type QueueListener = (jobs: PrintJob[]) => void;

export class PrintJobQueue {
  private jobs = new Map<string, PrintJob>();
  private jobListeners = new Set<JobListener>();
  private queueListeners = new Set<QueueListener>();
  private isProcessing = false;


  enqueue({
    data,
    source,
    receiptStyle
  }: {
    data: Order | DrawerReportData,
    source: "auto" | "manual",
    receiptStyle: ReceiptStyle
  }) {

    /*
    we will start with a list of printers
    each printer has some important flags to determine if it will get a job or not


    interface Action: {
      action_name: string
      parent_printer_vendor: "star" | "epson"
      parent_printer_mode: "kitchen" | "register" | "any"
      
    }

  payload: {
    body: drawer | order | Action // the thing to be printed or done
    diff?: drawer | order // if something was removed, added, or changes, what to emphasize
    diffType?: "add" | "correct" // add is for the second round of an order, such as after appetizers. correct is for removals and corrections
  }

  acceptsAutoPrint: boolean;
  acceptsManualPrint: boolean;

  acceptedCategories: category_id[];

  requestedStyle: "customer" | "kitchen" | "merchant";


  

    # data filter -> do what?
    data content can contain an order, a drawer report, or a specific action

    - the only action we have right now is open_register. paired with this
      command is a vendor type, and a mode type. so, we can exclude
      all printers that do not match the specified vendor or mode.
      for example, if open_register is paired with vendor "star" and mode "register",
      all target printers not of that vendor or mode will be disqualified

    - drawer report will exclude all kitchen printers immediately

    - orders will be a bit more lenient as some restaurants may want them to come to
      the register or the kitchen

    # source filter -> where to?
    the second filter will be by source, automatic or manual. this will be passed by the button being pressed
    this is especially important in the case of auto orders vs manual orders. for example, you might not want
    the register to auto print but you'd like it to print shit you do manually
    
    # category filter -> how many copies of the receipt?
    at this point, we will have a number of printers that have passed all the previous filters
    we will now check if there are any printers with the category filter attached
    say for example we have a printer with no category filter, and another with 
    the category filter for category_ids [1, 3]. assume that category 1 is alcohol and 3 is soda

    if there comes in an order with category_ids 1, 2, and 3, then a copy of the receipt with content
    only from categories 1 and 3 will go to the one filtering, whereas the one with no filter will print
    everything by default

    # styling
    finally, styling. this will almost never change throughout the lifecycle
    of this class, as it is fetched at init and really just dictates how the receipt
    should actually look

    styling should consider whether or not there is a diff attached to the job

    - if there is of type add, then the second round of items (such as the main course after appetizers)
    would be shown and accounted for, and emphasized that everything prior doesnt need to be made.
    - if there is of type correct, then there would be some signaling on the receipt component that
    a correction is being made to the order, and the previous items being striked out 

    


    
    */


  }



}