import { PrinterStore } from "..";
import { PrintJob, PrintRequest } from "../../../universal/interfaces";
import { Order } from "../../../universal/interfaces";
import { uuidv4 } from "zod";
import { Printer as PrinterDevice } from "./Printer";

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

    console.log("queue.ts: enqueue", request);

    // create a job object
    const jobs = this.buildJob(request);

    console.log("queue.ts: jobs", jobs);

    jobs.forEach((job) => {
      PrinterStore.getState().addJobToQueue(job);
    });

    console.log("queue.ts: jobs added to queue");

    this.processNext();

  }

  // returns array of jobs based on request conditions
  private buildJob(request: PrintRequest): PrintJob[] {
    console.log("queue.ts: buildJob", request);

    let targetPrinters = Array.from(PrinterStore.getState().printers.values()).filter(
      (printer: PrinterDevice) => printer.info.isConnnected.value
    );
    console.log("queue.ts: targetPrinters", targetPrinters);
    const receiptStyles = PrinterStore.getState().receiptStyles;

    if (!receiptStyles) {
      throw new Error("[queue.ts] no receipt styles");
    }
    if (targetPrinters.length === 0) {
      throw new Error("[queue.ts] no active printers");
    }

    console.log("queue.ts: source filter", request.source);

    // Source filter
    switch (request.source) {
      case "auto":
        targetPrinters = targetPrinters.filter((p) => p.info.acceptsAutoPrint.value);
        break;
      case "manual":
        targetPrinters = targetPrinters.filter((p) => p.info.acceptsManualPrint.value);
        break;
      default:
        throw new Error("[queue.ts] invalid source");
    }

    console.log("queue.ts: body type filter", request.payload.data.type);

    // Body type filter
    switch (request.payload.data.type) {
      case "order":
        break;
      case "drawer":
        targetPrinters = targetPrinters.filter((p) => !p.info.isKitchenPrinter.value);
        break;
      case "action":
        targetPrinters = targetPrinters.filter((p) => p.info.isRegisterPrinter.value);
        break;
    }

    console.log("queue.ts: targetPrinters after body type filter", targetPrinters);
    if (targetPrinters.length === 0) {
      throw new Error("[queue.ts] no printers matched this print request");
    }

    // Receipt style
    const receiptStyle = PrinterStore.getState().getReceiptStyle(request.requestedStyle);

    console.log("queue.ts: receiptStyle", receiptStyle);

    // Create one job per printer with appropriate data
    const jobs: PrintJob[] = targetPrinters.map((printer) => {
      console.log("queue.ts: creating job for printer", printer.id);
      console.log("queue.ts: request.payload.data", request.payload.data);
      let jobData = request.payload.data;
      console.log("queue.ts: jobData", jobData);

      // If this printer has category filters AND we're printing an order
      if (
        printer.info.acceptedCategoryIds.value?.length &&
        request.payload.data.type === "order"
      ) {
        const filteredOrder: Order = {
          ...(request.payload.data.body as Order),
          items: (request.payload.data.body as Order).items.filter((item) =>
            printer.info.acceptedCategoryIds.value?.includes(item.category_id) ?? false
          ),
        };

        console.log("queue.ts: filteredOrder", filteredOrder);
        jobData = {
          ...request.payload.data,
          body: filteredOrder,
        };
      }


      return {
        id: uuidv4().toString(), // sorry gio
        data: jobData,
        stuff: {
          componentLayoutCompleted: false,
          uri: "",
          attempt: 0,
        },
        receiptStyle: receiptStyle,
        status: "pending",
        error: null,
        targetPrinterId: printer.id, // Single printer per job
      } as PrintJob;
    });
    console.log("queue.ts: jobs", jobs);
    return jobs;
  }
  private complete(jobId: string, status: "completed" | "failed", error?: unknown) {

    switch (status) {
      case "completed":
        PrinterStore.getState().updateJob(jobId, ["status"], "completed");
        PrinterStore.getState().updateJob(jobId, ["error"], null);
        break;
      case "failed":
        console.error(`[PrintProcessor] Job ${jobId} failed`);
        PrinterStore.getState().updateJob(jobId, ["status"], "failed");
        PrinterStore.getState().updateJob(
          jobId,
          ["error"],
          error instanceof Error ? error.message : error ? String(error) : "Print job failed"
        );
        break;
    }

    PrinterStore.setState((state) => {
      if (state.currentJobId === jobId) {
        state.currentJobId = null;
      }
      state.isProcessing = false;
    });

    void this.processNext();
  }


  private async processNext() {
    console.log("queue.ts: processNext");

    if (PrinterStore.getState().isProcessing) {
      return;
    }

    const jobs = PrinterStore.getState().jobs;
    const nextJob = Array.from(jobs.values()).find(job => job.status === "pending");


    if (!nextJob) {
      PrinterStore.setState((state) => {
        state.isProcessing = false;
      });
      return;
    }

    console.log("queue.ts: nextJob", nextJob);

    PrinterStore.setState((state) => {
      state.currentJobId = nextJob.id;
      state.isProcessing = true;
    });

    console.log("queue.ts: processing nextJob");

    try {
      await this.processJob(nextJob);
    } catch (error) {
      console.error(`[PrintProcessor] Job ${nextJob.id} failed:`, error);
      this.complete(nextJob.id, "failed", error);
    }
  }

  private getTargetPrinter(job: PrintJob): PrinterDevice {
    const printer = PrinterStore.getState().printers.get(job.targetPrinterId);
    if (!printer) {
      throw new Error(`Target printer ${job.targetPrinterId} not found`);
    }
    if (!printer.info.isConnnected.value) {
      throw new Error(`Target printer ${job.targetPrinterId} is not connected`);
    }
    return printer;
  }

  private async printCapturedJob(jobId: string, uri: string) {
    const job = PrinterStore.getState().jobs.get(jobId);
    if (!job) {
      throw new Error(`Job ${jobId} not found`);
    }

    try {
      PrinterStore.getState().updateJob(jobId, ["status"], "printing");
      const printer = this.getTargetPrinter(job);
      const result = await printer.print(uri);

      if (!result.success) {
        throw result.error ?? new Error(`Printer ${printer.id} failed to print`);
      }

      this.complete(jobId, "completed");
    } catch (error) {
      this.complete(jobId, "failed", error);
    }
  }


  public notifyStepUpdate(
    jobId: string,
    step: "capture" | "print",
    status: "success" | "failure",
    data?: any,
    error?: any
  ) {

    switch (step) {
      case "capture":
        if (status === "success") {
          PrinterStore.getState().updateJob(jobId, ["status"], "captured");
          PrinterStore.getState().updateJob(jobId, ["stuff", "uri"], data);
          console.log("Capture job completed successfully");
          void this.printCapturedJob(jobId, data);
        } else {
          this.complete(jobId, "failed", error);
          console.error(`[PrintProcessor] Capture job ${jobId} failed:`, error);
        }
        break;
      case "print":
        if (status === "success") {
          this.complete(jobId, "completed");
          console.log("Print job completed successfully");
        } else {
          this.complete(jobId, "failed", error);
          console.error(`[PrintProcessor] Print job ${jobId} failed:`, error);
        }
        break;
      default:
        console.error(`[PrintProcessor] Invalid step: ${step}`);
    }

  }

  // can process job up to three times before giving up and marking as failed
  private async processJob(job: PrintJob): Promise<void> {
    console.log("queue.ts: processJob", job);
    if (job.stuff.attempt >= 3) {
      this.complete(job.id, "failed");
      return;
    }
    console.log("queue.ts: processJob: updating status to capturing");
    // Update status to processing
    PrinterStore.getState().updateJob(job.id, ["stuff", "attempt"], job.stuff.attempt + 1)

    PrinterStore.getState().updateJob(job.id, ["status"], "capturing")
    // Step 1: get receipt uri for current job


    // step 2. print image by printer id to target printer
    console.log(`[PrintProcessor] Sending to printer(s) for job ${job.id}`);


    // step 3. check for success or failure; update job status accordingly
  }



}
