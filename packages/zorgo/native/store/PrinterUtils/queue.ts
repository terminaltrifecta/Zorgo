import { log, device } from "../../../universal/log";
import { PrinterStore } from "..";
import { PrinterActionRequest, PrintJob } from "../../../universal/interfaces";
import { Order, PrintOrderRequest, PrintDrawerReportRequest, PrintMonthlyReportRequest } from "../../../universal/interfaces";
import { Printer as PrinterDevice } from "./Printer";
import ReceiptStore from "../../../universal/store/ReceiptStore";
import { ReceiptConfig, ReceiptConfigSchema } from "../../../universal/schemas";


let printJobSequence = 0;

function resolveReceiptConfig(type: "customer" | "kitchen" | "merchant"): ReceiptConfig {
  const receipts = ReceiptStore.getState().receipts;
  const match = receipts.find((r) => r.type === type);
  return match ? match.config : ReceiptConfigSchema.parse({});
}

function createPrintJobId(): string {
  printJobSequence += 1;
  return `print-job-${Date.now().toString(36)}-${printJobSequence.toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

const CAPTURE_TIMEOUT_MS = 15_000;

export class PrintProcessor {
  private static instance: PrintProcessor;
  private captureTimeouts = new Map<string, ReturnType<typeof setTimeout>>();

  private reconcileInFlight = false;
  private reconcileRetryTimeout: ReturnType<typeof setTimeout> | null = null;
  private reconcileBackoffMs = 5_000;
  private readonly RECONCILE_MAX_BACKOFF_MS = 60_000;


  /**
   * @returns Singleton instance of PrintProcessor class.
   * @description For processing orders in PrinterStore.
   */
  static getInstance(): PrintProcessor {
    if (!PrintProcessor.instance) {
      PrintProcessor.instance = new PrintProcessor();
    }
    return PrintProcessor.instance;
  }

  /**
   * @param request Object to be processed through all connected printers.
   * @description Transforms request into one or more jobs to be printed, or executed by printers.
   */
  enqueue(request: PrintOrderRequest | PrintDrawerReportRequest | PrintMonthlyReportRequest | PrinterActionRequest) {

    if (request.requestType === "PrintOrderRequest") {
      const activeStatuses = new Set<PrintJob["status"]>(["pending", "capturing", "captured", "printing"]);
      const duplicate = Array.from(PrinterStore.getState().jobs.values()).some(
        (j) =>
          j.data.requestType === "PrintOrderRequest" &&
          (j.data as PrintOrderRequest).order.order_id === request.order.order_id &&
          (j.data as PrintOrderRequest).requestedStyle === request.requestedStyle &&
          activeStatuses.has(j.status)
      );
      if (duplicate) {
        console.log("[queue] duplicate order print request ignored", {
          orderId: request.order.order_id,
          style: request.requestedStyle,
        });
        return;
      }
    }

    const jobs = this.buildJob(request);

    jobs.forEach((job) => {
      PrinterStore.getState()._createJob(job);
    });

    console.log("queue.ts: jobs added to queue");

    this.processNext();

  }

  // returns array of jobs based on request conditions
  private buildJob(request: PrintOrderRequest | PrintDrawerReportRequest | PrintMonthlyReportRequest | PrinterActionRequest): PrintJob[] {
    console.log("queue.ts: buildJob", request);

    // step 1. get available printers
    let targetPrinters = Array.from(PrinterStore.getState().printers.values()).filter(
      (printer: PrinterDevice) => printer.info.isConnnected.value
    );

    // step 2. guard for cases that shouldnt happen
    if (targetPrinters.length === 0) {
      console.error("[queue.ts] no active printers");
      return [];
    }


    // step 3. filter printers based on request source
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

    // step 4. printer filters based on 
    switch (request.requestType) {
      case "PrintOrderRequest":
        targetPrinters = targetPrinters.filter(
          (p) => p.info.receiptType.value === request.requestedStyle
        );
        break;
      case "PrintDrawerReportRequest":
        targetPrinters = targetPrinters.filter((p) => p.info.receiptType.value !== "kitchen");
        break;
      case "PrintMonthlyReportRequest":
        targetPrinters = targetPrinters.filter((p) => p.info.receiptType.value !== "kitchen");
        break;
      case "PrinterActionRequest":
        targetPrinters = targetPrinters.filter((p) => {
          if (p.provider !== request.vendor) {
            return false;
          }

          switch (request.requiredMode) {
            case "register":
              return p.info.receiptType.value !== "kitchen";
            case "kitchen":
              return p.info.receiptType.value === "kitchen";
            case "any":
              return true;
            default:
              return false;
          }
        });
        break;
    }

    console.log("queue.ts: targetPrinters after body type filter", targetPrinters);
    if (targetPrinters.length === 0) {
      console.error("[queue.ts] no printers matched this print request");

    }

    let jobs: PrintJob[] = [];

    targetPrinters.forEach((printer) => {

      // step 1. check if we're dealing with category filters

      switch (request.requestType) {
        case "PrintOrderRequest": {
          const acceptedCategoryIds = printer.info.acceptedCategoryIds.value;
          let orderForPrinter = request.order;

          if (acceptedCategoryIds?.length > 0) {
            const filteredItems = request.order.items.filter((item) => acceptedCategoryIds.includes(item.category_id));
            if (filteredItems.length === 0) {
              break;
            }
            orderForPrinter = { ...request.order, items: filteredItems };
          }

          const orderRequest: PrintOrderRequest = {
            ...request,
            order: orderForPrinter,
          };

          jobs.push({
            id: createPrintJobId(),
            data: orderRequest,
            targetPrinterId: printer.id,
            attempt: 0,
            status: "pending",
            error: null,
            receiptStyle: resolveReceiptConfig(
              printer.info.receiptType.value as "customer" | "kitchen" | "merchant"
            ),
          });
          break;
        }
        case "PrintDrawerReportRequest":
          jobs.push({
            id: createPrintJobId(),
            data: { ...request },
            targetPrinterId: printer.id,
            attempt: 0,
            status: "pending",
            error: null,
          });
          break;
        case "PrintMonthlyReportRequest":
          jobs.push({
            id: createPrintJobId(),
            data: { ...request },
            targetPrinterId: printer.id,
            attempt: 0,
            status: "pending",
            error: null,
          });
          break;
        case "PrinterActionRequest":
          jobs.push({
            id: createPrintJobId(),
            data: { ...request },
            targetPrinterId: printer.id,
            attempt: 0,
            status: "pending",
            error: null,
          });
          break;
      }

    })


    console.log("queue.ts: jobs", jobs);

    return jobs;
  }

  private clearCaptureTimeout(jobId: string) {
    const timeout = this.captureTimeouts.get(jobId);
    if (timeout) {
      clearTimeout(timeout);
      this.captureTimeouts.delete(jobId);
    }
  }

  private scheduleCaptureTimeout(jobId: string) {
    this.clearCaptureTimeout(jobId);
    const timeout = setTimeout(() => {
      this.captureTimeouts.delete(jobId);
      const job = PrinterStore.getState().jobs.get(jobId);
      if (job?.status === "capturing") {
        console.error(`[PrintProcessor] Capture timed out for job ${jobId}`);
        this.complete(jobId, "failed", new Error("Receipt capture timed out"));
      }
    }, CAPTURE_TIMEOUT_MS);
    this.captureTimeouts.set(jobId, timeout);
  }

  private complete(jobId: string, status: "completed" | "failed", error?: unknown) {
    this.clearCaptureTimeout(jobId);
    console.log("[print-queue] complete requested", {
      jobId,
      status,
      error: error instanceof Error ? error.message : error ? String(error) : null,
    });

    switch (status) {
      case "completed":
        PrinterStore.getState().updateJob(jobId, ["status"], "completed");
        PrinterStore.getState().updateJob(jobId, ["error"], null);
        break;
      case "failed": {
        console.error(`[PrintProcessor] Job ${jobId} failed`);
        PrinterStore.getState().updateJob(jobId, ["status"], "failed");
        PrinterStore.getState().updateJob(
          jobId,
          ["error"],
          error instanceof Error ? error.message : error ? String(error) : "Print job failed"
        );
        const failedJob = PrinterStore.getState().jobs.get(jobId);
        if (failedJob?.targetPrinterId) {
          const reason = error instanceof Error ? error.message : String(error);
          const jobType = failedJob.data.requestType
            .replace("PrintOrderRequest", "order")
            .replace("PrintDrawerReportRequest", "drawer_report")
            .replace("PrintMonthlyReportRequest", "monthly_report")
            .replace("PrinterActionRequest", "action");
          log.error(device.print_failed, {
            printer_id: failedJob.targetPrinterId,
            job_type: jobType,
            reason,
          }, error);
          PrinterStore.getState().updatePrinter(failedJob.targetPrinterId, {
            isConnnected: { name: "isConnnected", type: "boolean", value: false },
            status: { name: "status", type: "readonly", value: "disconnected" },
          });
        }
        void this.triggerReconcile();
        break;
      }
    }

    PrinterStore.setState((state) => ({
      currentJobId: state.currentJobId === jobId ? null : state.currentJobId,
      isProcessing: false,
    }));

    void this.processNext();
  }


  private async triggerReconcile() {
    if (this.reconcileInFlight || this.reconcileRetryTimeout !== null) {
      console.log("[queue] reconcile already in flight or scheduled, skipping");
      return;
    }

    this.reconcileInFlight = true;
    try {
      await PrinterStore.getState().reconcilePrinters();
    } finally {
      this.reconcileInFlight = false;
    }

    const hasConnected = Array.from(PrinterStore.getState().printers.values())
      .some((p) => p.info.isConnnected.value);

    if (hasConnected) {
      this.reconcileBackoffMs = 5_000;
      this.retryFailedJobs();
    } else {
      console.log(`[queue] no printers connected after reconcile, retrying in ${this.reconcileBackoffMs}ms`);
      this.reconcileRetryTimeout = setTimeout(() => {
        this.reconcileRetryTimeout = null;
        void this.triggerReconcile();
      }, this.reconcileBackoffMs);
      this.reconcileBackoffMs = Math.min(this.reconcileBackoffMs * 2, this.RECONCILE_MAX_BACKOFF_MS);
    }
  }

  private retryFailedJobs() {
    const { jobs, printers } = PrinterStore.getState();

    const connectedPrinterIds = new Set(
      Array.from(printers.values())
        .filter((p) => p.info.isConnnected.value)
        .map((p) => p.id)
    );

    if (connectedPrinterIds.size === 0) {
      console.log("[queue] retryFailedJobs: no connected printers, skipping");
      return;
    }

    const toRetry = Array.from(jobs.values()).filter(
      (j) =>
        j.status === "failed" &&
        j.attempt < 3 &&
        connectedPrinterIds.has(j.targetPrinterId)
    );

    if (toRetry.length === 0) {
      console.log("[queue] retryFailedJobs: no retryable jobs");
      return;
    }

    console.log("[queue] retryFailedJobs: resetting jobs to pending after reconnect", {
      count: toRetry.length,
      jobIds: toRetry.map((j) => j.id),
    });

    for (const job of toRetry) {
      PrinterStore.getState().updateJob(job.id, ["status"], "pending");
      PrinterStore.getState().updateJob(job.id, ["error"], null);
    }

    void this.processNext();
  }

  private async processNext() {
    console.log("[print-queue] processNext called");

    if (PrinterStore.getState().isProcessing) {
      console.log("[print-queue] processNext skipped because queue is already processing", {
        currentJobId: PrinterStore.getState().currentJobId,
      });
      return;
    }

    const jobs = PrinterStore.getState().jobs;
    const nextJob = Array.from(jobs.values()).find(job => job.status === "pending");


    if (!nextJob) {
      console.log("[print-queue] processNext found no pending job");
      PrinterStore.setState({ isProcessing: false });
      return;
    }


    // what the receipt renders is determined by the current job in the receipt store.
    PrinterStore.setState({ currentJobId: nextJob.id, isProcessing: true });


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
      console.error(`[queue] job ${job.id} cannot execute — target printer disappeared from printer list`, {
        targetPrinterId: job.targetPrinterId,
        jobType: job.data.requestType,
      });
      throw new Error(`Target printer ${job.targetPrinterId} not found`);
    }
    if (!printer.info.isConnnected.value) {
      console.error(`[queue] job ${job.id} cannot execute — target printer is not connected`, {
        targetPrinterId: job.targetPrinterId,
        name: printer.name,
        provider: printer.provider,
        status: printer.info.status.value,
        jobType: job.data.requestType,
      });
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
      console.log("[print-queue] print captured job start", {
        jobId,
        targetPrinterId: job.targetPrinterId,
        uri,
        currentJobId: PrinterStore.getState().currentJobId,
      });
      PrinterStore.getState().updateJob(jobId, ["status"], "printing");
      const printer = this.getTargetPrinter(job);
      const result = await printer.print(uri);
      console.log("[print-queue] printer.print result", {
        jobId,
        targetPrinterId: printer.id,
        success: result.success,
        error: result.error instanceof Error ? result.error.message : result.error ? String(result.error) : null,
      });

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
    console.log("[print-queue] notify step update", {
      jobId,
      step,
      status,
      hasData: Boolean(data),
      error: error instanceof Error ? error.message : error ? String(error) : null,
      currentJobId: PrinterStore.getState().currentJobId,
    });

    switch (step) {
      case "capture":
        this.clearCaptureTimeout(jobId);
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

    if (job.attempt >= 3) {
      this.complete(job.id, "failed");
      return;
    }
    // Update status to processing
    PrinterStore.getState().updateJob(job.id, ["attempt"], job.attempt + 1)

    if (job.data.requestType === "PrinterActionRequest") {
      try {
        PrinterStore.getState().updateJob(job.id, ["status"], "running");
        const printer = this.getTargetPrinter(job);

        switch (job.data.action_name) {
          case "open_register": {
            const result = await printer.openCashRegister();
            if (!result.success) {
              throw result.error ?? new Error(`Printer ${printer.id} failed to open cash register`);
            }
            this.complete(job.id, "completed");
            return;
          }
          default:
            throw new Error(`Unsupported printer action: ${String(job.data.action_name)}`);
        }
      } catch (error) {
        this.complete(job.id, "failed", error);
        return;
      }
    }

    PrinterStore.getState().updateJob(job.id, ["status"], "capturing");
    this.scheduleCaptureTimeout(job.id);
    // Step 1: get receipt uri for current job


    // step 2. print image by printer id to target printer
    console.log(`[PrintProcessor] Sending to printer(s) for job ${job.id}`);


    // step 3. check for success or failure; update job status accordingly
  }



}
