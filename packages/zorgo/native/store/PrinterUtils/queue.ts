import { log, device } from "../../../universal/log";
import PrinterStore from "../PrinterStore";
import { PrinterActionRequest, PrintJob } from "../../../universal/interfaces";
import { Order, PrintOrderRequest, PrintDrawerReportRequest, PrintMonthlyReportRequest } from "../../../universal/interfaces";
import { Printer as PrinterDevice } from "./Printer";
import ReceiptStore from "../../../universal/store/ReceiptStore";
import { PrintTimingsSchema, ReceiptConfig, ReceiptConfigSchema } from "../../../universal/schemas";
import { File } from "expo-file-system";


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

function describeJobType(requestType: PrintJob["data"]["requestType"]): string {
  return requestType
    .replace("PrintOrderRequest", "order")
    .replace("PrintDrawerReportRequest", "drawer_report")
    .replace("PrintMonthlyReportRequest", "monthly_report")
    .replace("PrinterActionRequest", "action");
}

const CAPTURE_TIMEOUT_MS = 15_000;
const PRINT_TIMEOUT_MS = 30_000;
const JOB_EXPIRY_MS = 30 * 60 * 1000;

export class PrintProcessor {
  private static instance: PrintProcessor | undefined;
  private jobTimeouts = new Map<string, ReturnType<typeof setTimeout>>();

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

  /** Test-only: clears the singleton so each test starts with a fresh processor. */
  static resetInstance(): void {
    PrintProcessor.instance = undefined;
  }

  /**
   * @param request Object to be processed through all connected printers.
   * @description Transforms request into one or more jobs to be printed, or executed by printers.
   */
  enqueue(request: PrintOrderRequest | PrintDrawerReportRequest | PrintMonthlyReportRequest | PrinterActionRequest) {

    if (request.requestType === "PrintOrderRequest") {
      const activeStatuses = new Set<PrintJob["status"]>(["pending", "capturing", "captured", "printing", "failed"]);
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

  // Printers currently eligible for this request — used both to fan out jobs at
  // enqueue time and to lazily resolve an unresolved job's target at process time.
  private matchPrinters(request: PrintOrderRequest | PrintDrawerReportRequest | PrintMonthlyReportRequest | PrinterActionRequest): PrinterDevice[] {
    let targetPrinters = Array.from(PrinterStore.getState().printers.values()).filter(
      (printer: PrinterDevice) => printer.info.isConnnected.value
    );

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

    return targetPrinters;
  }

  // returns array of jobs based on request conditions
  private buildJob(request: PrintOrderRequest | PrintDrawerReportRequest | PrintMonthlyReportRequest | PrinterActionRequest): PrintJob[] {
    console.log("queue.ts: buildJob", request);

    const targetPrinters = this.matchPrinters(request);

    console.log("queue.ts: targetPrinters after body type filter", targetPrinters);

    // No printer connected/matched at all (Q7/Q8): queue one unresolved job instead of
    // dropping the request — `targetPrinterId: null` gets re-resolved at process time
    // once a matching printer connects.
    const printersToBuildFor: (PrinterDevice | null)[] =
      targetPrinters.length > 0 ? targetPrinters : [null];
    if (targetPrinters.length === 0) {
      console.error("[queue.ts] no printers matched this print request — queuing unresolved");
      log.warn(device.print_failed, {
        printer_id: null,
        job_type: describeJobType(request.requestType),
        reason: "no_printer_available",
        order_id: request.requestType === "PrintOrderRequest" ? request.order.order_id : null,
        timings: PrintTimingsSchema.parse({}),
      });
    }

    let jobs: PrintJob[] = [];

    printersToBuildFor.forEach((printer) => {

      // step 1. check if we're dealing with category filters

      switch (request.requestType) {
        case "PrintOrderRequest": {
          const acceptedCategoryIds = printer?.info.acceptedCategoryIds.value;
          let orderForPrinter = request.order;

          if (acceptedCategoryIds?.length > 0) {
            const filteredItems = request.order.items.filter((item) => acceptedCategoryIds.includes(item.category_id));
            if (filteredItems.length === 0) {
              console.error("[queue.ts] printer's accepted categories filtered out every item — skipping this printer for this order");
              log.warn(device.print_failed, {
                printer_id: printer?.id ?? null,
                job_type: describeJobType(request.requestType),
                reason: "no_matching_category_items",
                order_id: request.order.order_id,
                timings: PrintTimingsSchema.parse({}),
              });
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
            targetPrinterId: printer?.id ?? null,
            attempt: 0,
            createdAt: Date.now(),
            status: "pending",
            error: null,
            order_id: orderForPrinter.order_id,
            order_code: orderForPrinter.order_code,
            timings: PrintTimingsSchema.parse({}),
            receiptStyle: resolveReceiptConfig(
              (printer?.info.receiptType.value as "customer" | "kitchen" | "merchant" | undefined)
                ?? request.requestedStyle
                ?? "kitchen"
            ),
          });
          break;
        }
        case "PrintDrawerReportRequest":
          jobs.push({
            id: createPrintJobId(),
            data: { ...request },
            targetPrinterId: printer?.id ?? null,
            attempt: 0,
            createdAt: Date.now(),
            status: "pending",
            error: null,
            timings: PrintTimingsSchema.parse({}),
          });
          break;
        case "PrintMonthlyReportRequest":
          jobs.push({
            id: createPrintJobId(),
            data: { ...request },
            targetPrinterId: printer?.id ?? null,
            attempt: 0,
            createdAt: Date.now(),
            status: "pending",
            error: null,
            timings: PrintTimingsSchema.parse({}),
          });
          break;
        case "PrinterActionRequest":
          jobs.push({
            id: createPrintJobId(),
            data: { ...request },
            targetPrinterId: printer?.id ?? null,
            attempt: 0,
            createdAt: Date.now(),
            status: "pending",
            error: null,
            timings: PrintTimingsSchema.parse({}),
          });
          break;
      }

    })


    console.log("queue.ts: jobs", jobs);

    return jobs;
  }

  private clearJobTimeout(jobId: string) {
    const timeout = this.jobTimeouts.get(jobId);
    if (timeout) {
      clearTimeout(timeout);
      this.jobTimeouts.delete(jobId);
    }
  }

  // Guards any stage a job can hang in — capture, or an unbounded SDK call
  // (print/action) — by failing the job if it's still in `expectedStatus` once
  // the timer fires. Without this, a hung SDK call never reaches complete(),
  // isProcessing stays true forever, and processNext's expiry sweep (which only
  // runs once isProcessing is false) stalls for every other job too.
  private scheduleJobTimeout(jobId: string, ms: number, expectedStatus: PrintJob["status"], message: string) {
    this.clearJobTimeout(jobId);
    const timeout = setTimeout(() => {
      this.jobTimeouts.delete(jobId);
      const job = PrinterStore.getState().jobs.get(jobId);
      if (job?.status === expectedStatus) {
        console.error(`[PrintProcessor] ${message} for job ${jobId}`);
        this.complete(jobId, "failed", new Error(message));
      }
    }, ms);
    this.jobTimeouts.set(jobId, timeout);
  }

  // Handles the job side of an outcome — status, the events log, cleanup. Never
  // touches printer connectivity state; see handlePrinterFailure for that, called
  // separately by whichever call site actually contacted hardware.
  //
  // "failed" is not terminal: the job stays in the queue so processNext's own
  // selection can retry it later (health-check tick, reconnect, next enqueue —
  // see processNext). It's deleted here only once it's actually past
  // JOB_EXPIRY_MS, same as the expiry sweep already does for unresolved jobs.
  private complete(jobId: string, status: "completed" | "failed", error?: unknown) {
    this.clearJobTimeout(jobId);
    console.log("[print-queue] complete requested", {
      jobId,
      status,
      error: error instanceof Error ? error.message : error ? String(error) : null,
    });

    switch (status) {
      case "completed": {
        PrinterStore.getState().updateJob(jobId, ["status"], "completed");
        PrinterStore.getState().updateJob(jobId, ["error"], null);
        const completedJob = PrinterStore.getState().jobs.get(jobId);
        if (completedJob) {
          log.info(device.print_succeeded, {
            printer_id: completedJob.targetPrinterId,
            job_type: describeJobType(completedJob.data.requestType),
            order_id: completedJob.order_id ?? null,
            timings: completedJob.timings,
          });
        }
        break;
      }
      case "failed": {
        console.error(`[PrintProcessor] Job ${jobId} failed`);
        PrinterStore.getState().updateJob(jobId, ["status"], "failed");
        PrinterStore.getState().updateJob(
          jobId,
          ["error"],
          error instanceof Error ? error.message : error ? String(error) : "Print job failed"
        );
        const failedJob = PrinterStore.getState().jobs.get(jobId);
        if (failedJob) {
          const reason = error instanceof Error ? error.message : String(error);
          const jobType = describeJobType(failedJob.data.requestType);
          log.error(device.print_failed, {
            printer_id: failedJob.targetPrinterId,
            job_type: jobType,
            reason,
            order_id: failedJob.order_id ?? null,
            timings: failedJob.timings,
          }, error);
        }
        break;
      }
    }

    // Terminal state reached — delete the captured tmpfile (if any) and drop the
    // job from the in-memory queue. The events log (above) is the durable record;
    // this Map is just working memory for the active/recent queue.
    const finishedJob = PrinterStore.getState().jobs.get(jobId);
    if (finishedJob?.uri) {
      try {
        new File(finishedJob.uri).delete();
      } catch (err) {
        console.error(`[PrintProcessor] failed to delete tmpfile for job ${jobId}`, err);
      }
    }

    const isStale = status === "failed" && finishedJob && Date.now() - finishedJob.createdAt > JOB_EXPIRY_MS;

    if (status === "completed" || isStale) {
      PrinterStore.setState((state) => {
        const jobs = new Map(state.jobs);
        jobs.delete(jobId);
        return {
          jobs,
          currentJobId: state.currentJobId === jobId ? null : state.currentJobId,
          isProcessing: false,
        };
      });
    } else {
      PrinterStore.setState((state) => ({
        currentJobId: state.currentJobId === jobId ? null : state.currentJobId,
        isProcessing: false,
      }));
    }

    // Exclude this job so a retryable failure doesn't immediately re-enter itself.
    void this.processNext(jobId);
  }

  // Called only by the two call sites that actually attempted to talk to a printer
  // (print, action) — never assume disconnection from an error alone. Asks the
  // printer for real via getDeviceStatus(); only marks it disconnected, and only
  // kicks off reconcile, if that live check itself fails. A print/action failure
  // with a healthy status check (paper jam, cover open, etc.) leaves printer state
  // untouched — there's nothing to reconnect.
  private async handlePrinterFailure(printerId: string) {
    const printer = PrinterStore.getState().printers.get(printerId);
    const statusCheck = printer ? await printer.getDeviceStatus() : { success: false };
    if (!statusCheck.success) {
      PrinterStore.getState().updatePrinter(printerId, {
        isConnnected: { name: "isConnnected", type: "boolean", value: false },
        status: { name: "status", type: "readonly", value: "disconnected" },
      });
      void this.triggerReconcile();
    }
  }

  public async triggerReconcile() {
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
      void this.processNext();
    } else {
      console.log(`[queue] no printers connected after reconcile, retrying in ${this.reconcileBackoffMs}ms`);
      this.reconcileRetryTimeout = setTimeout(() => {
        this.reconcileRetryTimeout = null;
        void this.triggerReconcile();
      }, this.reconcileBackoffMs);
      this.reconcileBackoffMs = Math.min(this.reconcileBackoffMs * 2, this.RECONCILE_MAX_BACKOFF_MS);
    }
  }

  // public: called by PrintProcessor internally, and by PrinterStore whenever a
  // printer connects/is discovered, to drain any jobs still waiting on one.
  public async processNext(excludeJobId?: string) {
    console.log("[print-queue] processNext called");

    if (PrinterStore.getState().isProcessing) {
      console.log("[print-queue] processNext skipped because queue is already processing", {
        currentJobId: PrinterStore.getState().currentJobId,
      });
      return;
    }

    // Flat 30-minute expiry replaces the old attempt-count cap.
    for (const job of PrinterStore.getState().jobs.values()) {
      if ((job.status === "pending" || job.status === "failed") && Date.now() - job.createdAt > JOB_EXPIRY_MS) {
        this.complete(job.id, "failed", new Error("expired"));
      }
    }

    // Re-target any job whose current printer (or lack of one) isn't connected —
    // matchPrinters is the one shared definition of "who can serve this job," so a
    // job fails over to a different healthy printer instead of being stuck
    // retrying a dead one forever. Covers both never-yet-resolved jobs and ones
    // whose originally-assigned printer has since gone down.
    for (const job of PrinterStore.getState().jobs.values()) {
      if (job.id === excludeJobId) continue;
      const targetConnected = job.targetPrinterId !== null
        && PrinterStore.getState().printers.get(job.targetPrinterId)?.info.isConnnected.value === true;
      if (targetConnected) continue;

      // Try each matching candidate in turn — a printer whose category filter would
      // drop the whole order (same check buildJob does at enqueue time) is skipped
      // rather than assigned, so re-targeting doesn't silently bypass that printer's
      // category restriction just because the job wasn't resolved until later.
      let assigned = false;
      for (const candidate of this.matchPrinters(job.data)) {
        if (job.data.requestType === "PrintOrderRequest") {
          const acceptedCategoryIds = candidate.info.acceptedCategoryIds.value;
          if (acceptedCategoryIds?.length > 0) {
            const filteredItems = job.data.order.items.filter((item) => acceptedCategoryIds.includes(item.category_id));
            if (filteredItems.length === 0) continue;
            PrinterStore.getState().updateJob(job.id, ["data", "order", "items"], filteredItems);
          }
          PrinterStore.getState().updateJob(
            job.id,
            ["receiptStyle"],
            resolveReceiptConfig(candidate.info.receiptType.value as "customer" | "kitchen" | "merchant")
          );
        }
        PrinterStore.getState().updateJob(job.id, ["targetPrinterId"], candidate.id);
        assigned = true;
        break;
      }
      if (!assigned) {
        // Keep the background reconcile/backoff loop running so this job gets a
        // chance without needing some other job to fail first. triggerReconcile
        // is guarded against overlapping loops, so calling it repeatedly is safe.
        void this.triggerReconcile();
      }
    }

    const jobs = PrinterStore.getState().jobs;
    let nextJob = Array.from(jobs.values()).find(job => job.targetPrinterId !== null && job.id !== excludeJobId);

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
    // Callers only reach here once processNext has already resolved a target for
    // this job — null at this point means that invariant broke, not a normal case.
    if (job.targetPrinterId === null) {
      throw new Error(`Job ${job.id} has no resolved target printer`);
    }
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

    let contactedPrinterId: string | null = null;
    try {
      console.log("[print-queue] print captured job start", {
        jobId,
        targetPrinterId: job.targetPrinterId,
        uri,
        currentJobId: PrinterStore.getState().currentJobId,
      });
      PrinterStore.getState().updateJob(jobId, ["status"], "printing");
      this.scheduleJobTimeout(jobId, PRINT_TIMEOUT_MS, "printing", "Print timed out");
      const printer = this.getTargetPrinter(job);
      contactedPrinterId = printer.id; // about to actually attempt the print
      const printStart = Date.now();
      let result: Awaited<ReturnType<typeof printer.print>>;
      try {
        result = await printer.print(uri);
      } finally {
        PrinterStore.getState().updateJob(jobId, ["timings", "print_ms"], Date.now() - printStart);
      }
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
      if (contactedPrinterId) {
        void this.handlePrinterFailure(contactedPrinterId);
      }
    }
  }


  // step is "capture" only — nothing in the app reports a "print" step here;
  // the actual print attempt and its outcome are handled in printCapturedJob.
  public notifyStepUpdate(
    jobId: string,
    step: "capture",
    status: "success" | "failure",
    data?: any,
    error?: any,
    timings?: Partial<PrintJob["timings"]>,
  ) {
    console.log("[print-queue] notify step update", {
      jobId,
      step,
      status,
      hasData: Boolean(data),
      error: error instanceof Error ? error.message : error ? String(error) : null,
      currentJobId: PrinterStore.getState().currentJobId,
    });

    this.clearJobTimeout(jobId);
    if (timings) {
      const job = PrinterStore.getState().jobs.get(jobId);
      if (job) {
        PrinterStore.getState().updateJob(jobId, ["timings"], { ...job.timings, ...timings });
      }
    }
    if (status === "success") {
      PrinterStore.getState().updateJob(jobId, ["status"], "captured");
      PrinterStore.getState().updateJob(jobId, ["uri"], data);
      console.log("Capture job completed successfully");
      void this.printCapturedJob(jobId, data);
    } else {
      // Capture never reaches the printer — nothing to do with printer state here.
      this.complete(jobId, "failed", error);
      console.error(`[PrintProcessor] Capture job ${jobId} failed:`, error);
    }
  }

  // Jobs no longer give up after N attempts — the expiry sweep in processNext already
  // guarantees a job reaching here hasn't gone stale. `attempt` is kept for telemetry.
  private async processJob(job: PrintJob): Promise<void> {

    PrinterStore.getState().updateJob(job.id, ["attempt"], job.attempt + 1)

    if (job.data.requestType === "PrinterActionRequest") {
      let contactedPrinterId: string | null = null;
      try {
        PrinterStore.getState().updateJob(job.id, ["status"], "running");
        const printer = this.getTargetPrinter(job);

        switch (job.data.action_name) {
          case "open_register": {
            contactedPrinterId = printer.id; // about to actually attempt the action
            this.scheduleJobTimeout(job.id, PRINT_TIMEOUT_MS, "running", "Cash register action timed out");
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
        if (contactedPrinterId) {
          void this.handlePrinterFailure(contactedPrinterId);
        }
        return;
      }
    }

    PrinterStore.getState().updateJob(job.id, ["status"], "capturing");
    this.scheduleJobTimeout(job.id, CAPTURE_TIMEOUT_MS, "capturing", "Receipt capture timed out");
    // Step 1: get receipt uri for current job


    // step 2. print image by printer id to target printer
    console.log(`[PrintProcessor] Sending to printer(s) for job ${job.id}`);


    // step 3. check for success or failure; update job status accordingly
  }



}
