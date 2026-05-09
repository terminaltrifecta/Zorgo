import { PrinterStore } from "..";
import { PrintJob, PrintRequest } from "../../../universal/interfaces";
import { Order, DrawerReportData, ReceiptStyle } from "../../../universal/interfaces";
import { v4 as uuidv4 } from 'uuid';
type JobListener = (job: PrintJob) => void;
type QueueListener = (jobs: PrintJob[]) => void;

export class PrintProcessor {
  private static instance: PrintProcessor;


  // object should be singleton
  static getInstance(): PrintProcessor {
    if (!PrintProcessor.instance) {
      PrintProcessor.instance = new PrintProcessor();
    }
    return PrintProcessor.instance;
  }

  enqueue(request: PrintRequest) {


    // create a job object
    const jobs = this.buildJob(request);

    jobs.forEach((job) => {
      PrinterStore.getState().addJobToQueue(job);
    });

  }

  // returns array of jobs based on request conditions
  private buildJob(request: PrintRequest): PrintJob[] {
    let targetPrinters = PrinterStore.getState().printers.filter(
      (printer) => printer.PrinterConfig.connected
    );
    const receiptStyles = PrinterStore.getState().receiptStyles;

    if (!receiptStyles) {
      throw new Error("[queue.ts] no receipt styles");
    }
    if (targetPrinters.length === 0) {
      throw new Error("[queue.ts] no active printers");
    }

    // Source filter
    switch (request.source) {
      case "auto":
        targetPrinters = targetPrinters.filter((p) => p.PrinterConfig.acceptsAutoPrint);
        break;
      case "manual":
        targetPrinters = targetPrinters.filter((p) => p.PrinterConfig.acceptsManualPrint);
        break;
      default:
        throw new Error("[queue.ts] invalid source");
    }

    // Body type filter
    switch (request.payload.bodyType) {
      case "order":
        break;
      case "drawer":
        targetPrinters = targetPrinters.filter((p) => !p.PrinterConfig.roles.kitchen);
        break;
      case "action":
        targetPrinters = targetPrinters.filter((p) => p.PrinterConfig.roles.register);
        break;
    }

    // Receipt style
    const receiptStyle = receiptStyles[request.requestedStyle];
    if (!receiptStyle) {
      throw new Error("[queue.ts] invalid requested style");
    }

    // Create one job per printer with appropriate data
    const jobs: PrintJob[] = targetPrinters.map((printer) => {
      let jobData = request.payload.data;

      // If this printer has category filters AND we're printing an order
      if (
        printer.PrinterConfig.acceptedCategoryIds?.length &&
        request.payload.bodyType === "order"
      ) {
        const filteredOrder: Order = {
          ...(request.payload.data.body as Order),
          items: (request.payload.data.body as Order).items.filter((item) =>
            printer.PrinterConfig.acceptedCategoryIds!.includes(item.category_id)
          ),
        };

        jobData = {
          ...request.payload.data,
          body: filteredOrder,
        };
      }

      return {
        id: uuidv4(),
        data: jobData,
        receiptStyle: receiptStyle,
        status: "pending",
        targetPrinterIds: [printer.id], // Single printer per job
      } as PrintJob;
    });

    return jobs;
  }
  // on job completion
  private complete(jobId: string, status: "completed" | "failed") {

    switch (status) {
      case "completed":
        PrinterStore.getState().updateJob(jobId, ["status"], "completed");
        break;
      case "failed":
        // add logic to retry n times
        PrinterStore.getState().updateJob(jobId, ["status"], "failed");
        break;
    }

    this.processNext();
  }


  private async processNext() {
    if (PrinterStore.getState().isProcessing) return;

    const jobs = PrinterStore.getState().jobs;
    const nextJob = Array.from(jobs.values()).find(job => job.status === "pending");


    if (!nextJob) {
      PrinterStore.setState((state) => {
        state.isProcessing = false;
      });
      return;
    }

    PrinterStore.setState((state) => {
      state.currentJob = nextJob;
      state.isProcessing = true;
    });

    try {
      await this.processJob(nextJob);
      this.complete(nextJob.id, "completed");
    } catch (error) {
      console.error(`[PrintProcessor] Job ${nextJob.id} failed:`, error);
      this.complete(nextJob.id, "failed");
    }
  }

  private async processJob(job: PrintJob): Promise<void> {
    // Update status to processing
    PrinterStore.getState().updateJob(job.id, ["status"], "pending")

    PrinterStore.getState().updateJob(job.id, ["status"], "capturing")
    // Step 1: get receipt uri for current job


    // step 2. print image by printer id to target printer
    console.log(`[PrintProcessor] Sending to printer(s) for job ${job.id}`);


    // step 3. check for success or failure; update job status accordingly
  }



}