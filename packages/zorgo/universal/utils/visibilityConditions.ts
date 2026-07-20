import {
  Platforms,
  type VisibilityConditionDocument,
  type VisibilityConditionGroupNode,
  type VisibilityConditionGroup,
  type VisibilityConditionNode,
  type VisibilityConstantNode,
  type VisibilityDayCode,
  type VisibilityDayOperator,
  type VisibilityEvaluationContext,
  type VisibilityLogicalOperator,
  type VisibilityPlatformOperator,
  type VisibilityPlatformRuleNode,
  type VisibilityRuleNode,
  type VisibilityTimeOperator,
  type VisibilityTimeRangeValue,
  type VisibilityTimeRuleNode,
} from "../interfaces";

const DAY_CODES: VisibilityDayCode[] = ["m", "t", "w", "th", "f", "sa", "su"];
const DAY_LABELS: Record<VisibilityDayCode, string> = {
  m: "M",
  t: "T",
  w: "W",
  th: "R",
  f: "F",
  sa: "S",
  su: "S",
};

const PLATFORM_LABELS: Record<Exclude<Platforms, Platforms.KitchenDisplay>, string> = {
  [Platforms.Website]: "Website",
  [Platforms.Kiosk]: "Kiosk",
  [Platforms.Pos]: "POS",
};

export class VisibilityConditionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "VisibilityConditionError";
  }
}

export function createVisibilityNodeId(): string {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }

  return `vis_${Math.random().toString(36).slice(2, 10)}`;
}

export function createVisibilityConditionDocument(): VisibilityConditionDocument {
  return {
    version: 1,
    root: createVisibilityGroupNode(),
  };
}

export function createVisibilityGroupNode(
  operator: VisibilityLogicalOperator = "and",
): VisibilityConditionGroupNode {
  return {
    id: createVisibilityNodeId(),
    type: "group",
    name: null,
    operator,
    children: [],
  };
}

export function createVisibilityRuleNode(
  variable: VisibilityRuleNode["variable"] = "dayOfWeek",
): VisibilityRuleNode {
  switch (variable) {
    case "currentTime":
      return {
        id: createVisibilityNodeId(),
        type: "rule",
        variable: "currentTime",
        operator: "before",
        value: "15:00",
      };
    case "platform":
      return {
        id: createVisibilityNodeId(),
        type: "rule",
        variable: "platform",
        operator: "is",
        value: Platforms.Website,
      };
    case "dayOfWeek":
    default:
      return {
        id: createVisibilityNodeId(),
        type: "rule",
        variable: "dayOfWeek",
        operator: "is_any_of",
        value: ["m"],
      };
  }
}

export function createVisibilityNeverNode(): VisibilityConstantNode {
  return {
    id: createVisibilityNodeId(),
    type: "constant",
    keyword: "never",
    value: false,
  };
}

export function createVisibilityAlwaysNode(): VisibilityConstantNode {
  return {
    id: createVisibilityNodeId(),
    type: "constant",
    keyword: "always",
    value: true,
  };
}

export function buildVisibilityEvaluationContext(input?: {
  date?: Date;
  platform?: Platforms;
}): VisibilityEvaluationContext {
  const date = input?.date ?? new Date();
  const dayMap: VisibilityDayCode[] = ["su", "m", "t", "w", "th", "f", "sa"];
  const hours = date.getHours().toString().padStart(2, "0");
  const minutes = date.getMinutes().toString().padStart(2, "0");

  return {
    dayOfWeek: dayMap[date.getDay()] ?? "m",
    currentTime: `${hours}:${minutes}`,
    platform: input?.platform ?? Platforms.Website,
  };
}

export function validateVisibilityConditionDocument(
  document: VisibilityConditionDocument,
): void {
  if (document.version !== 1) {
    throw new VisibilityConditionError(
      "Unsupported visibility condition version.",
    );
  }

  validateNode(document.root);
}

export function evaluateVisibilityCondition(
  document: VisibilityConditionDocument,
  context: VisibilityEvaluationContext,
): boolean {
  validateVisibilityConditionDocument(document);
  return evaluateNode(document.root, context);
}

export function summarizeVisibilityCondition(
  document: VisibilityConditionDocument,
): string {
  return summarizeNode(document.root);
}

export function describeVisibilityConditionGroup(
  group: Pick<VisibilityConditionGroup, "name" | "platform" | "condition">,
): string {
  return `${group.name}: ${PLATFORM_LABELS[group.platform]} · ${summarizeVisibilityCondition(group.condition)}`;
}

export function getVisibilityDayOptions(): Array<{
  value: VisibilityDayCode;
  label: string;
}> {
  return DAY_CODES.map((value) => ({
    value,
    label: DAY_LABELS[value],
  }));
}

export function getVisibilityPlatformOptions(): Array<{
  value: Platforms;
  label: string;
}> {
  return (Object.keys(PLATFORM_LABELS) as Platforms[]).map(
    (value) => ({
      value,
      label: PLATFORM_LABELS[value],
    }),
  );
}

export function getVisibilityRuleVariableOptions(): Array<{
  value: VisibilityRuleNode["variable"] | "never" | "always";
  label: string;
}> {
  return [
    { value: "dayOfWeek", label: "Day of Week" },
    { value: "currentTime", label: "Current Time" },
    { value: "platform", label: "Platform" },
    { value: "always", label: "Always" },
    { value: "never", label: "Never" },
  ];
}

export function getDayOperatorOptions(): Array<{
  value: VisibilityDayOperator;
  label: string;
}> {
  return [
    { value: "is_any_of", label: "is any of" },
    { value: "is_not_any_of", label: "is not any of" },
  ];
}

export function getTimeOperatorOptions(): Array<{
  value: VisibilityTimeOperator;
  label: string;
}> {
  return [
    { value: "before", label: "is before" },
    { value: "after", label: "is after" },
    { value: "between", label: "is between" },
    { value: "on_or_before", label: "is on or before" },
    { value: "on_or_after", label: "is on or after" },
  ];
}

export function getPlatformOperatorOptions(): Array<{
  value: VisibilityPlatformOperator;
  label: string;
}> {
  return [
    { value: "is", label: "is" },
    { value: "is_not", label: "is not" },
    { value: "is_any_of", label: "is any of" },
  ];
}

function validateNode(node: VisibilityConditionNode): void {
  switch (node.type) {
    case "group":
      if (node.children.length === 0) {
        throw new VisibilityConditionError("Condition groups cannot be empty.");
      }
      node.children.forEach(validateNode);
      return;
    case "constant":
      return;
    case "rule":
      validateRule(node);
      return;
    default:
      throw new VisibilityConditionError("Unknown visibility condition node.");
  }
}

function validateRule(node: VisibilityRuleNode): void {
  if (node.variable === "dayOfWeek") {
    if (!Array.isArray(node.value) || node.value.length === 0) {
      throw new VisibilityConditionError(
        "Day-of-week rules require at least one day.",
      );
    }
    return;
  }

  if (node.variable === "platform") {
    const values = Array.isArray(node.value) ? node.value : [node.value];
    if (values.length === 0) {
      throw new VisibilityConditionError(
        "Platform rules require at least one platform.",
      );
    }
    return;
  }

  if (node.variable === "currentTime") {
    if (node.operator === "between") {
      if (
        typeof node.value !== "object" ||
        node.value == null ||
        !("start" in node.value) ||
        !("end" in node.value)
      ) {
        throw new VisibilityConditionError(
          "Between rules require a start and end time.",
        );
      }
      validateTimeString(node.value.start);
      validateTimeString(node.value.end);
      return;
    }

    if (typeof node.value !== "string") {
      throw new VisibilityConditionError(
        "Time rules require a single time value.",
      );
    }
    validateTimeString(node.value);
  }
}

function evaluateNode(
  node: VisibilityConditionNode,
  context: VisibilityEvaluationContext,
): boolean {
  if (node.type === "group") {
    return node.operator === "and"
      ? node.children.every((child) => evaluateNode(child, context))
      : node.children.some((child) => evaluateNode(child, context));
  }

  if (node.type === "constant") {
    return node.value;
  }

  return evaluateRule(node, context);
}

function evaluateRule(
  node: VisibilityRuleNode,
  context: VisibilityEvaluationContext,
): boolean {
  switch (node.variable) {
    case "dayOfWeek": {
      const values = node.value;
      return node.operator === "is_any_of"
        ? values.includes(context.dayOfWeek)
        : !values.includes(context.dayOfWeek);
    }
    case "platform": {
      const values = Array.isArray(node.value) ? node.value : [node.value];
      switch (node.operator) {
        case "is":
          return context.platform === values[0];
        case "is_not":
          return context.platform !== values[0];
        case "is_any_of":
          return values.includes(context.platform);
      }
    }
    case "currentTime": {
      const current = timeStringToMinutes(context.currentTime);
      if (node.operator === "between") {
        const value = node.value as VisibilityTimeRangeValue;
        const start = timeStringToMinutes(value.start);
        const end = timeStringToMinutes(value.end);
        return current >= start && current <= end;
      }

      const comparison = timeStringToMinutes(node.value as string);
      switch (node.operator) {
        case "before":
          return current < comparison;
        case "after":
          return current > comparison;
        case "on_or_before":
          return current <= comparison;
        case "on_or_after":
          return current >= comparison;
        default:
          return false;
      }
    }
    default:
      return false;
  }
}

function summarizeNode(node: VisibilityConditionNode): string {
  if (node.type === "constant") {
    return node.keyword === "always" ? "Always" : "Never show";
  }

  if (node.type === "rule") {
    return summarizeRule(node);
  }

  if (node.children.length === 0) {
    return "Empty group";
  }

  const joined = node.children
    .map((child) => summarizeNode(child))
    .join(` ${node.operator.toUpperCase()} `);

  return node.children.length > 1 ? `(${joined})` : joined;
}

function summarizeRule(node: VisibilityRuleNode): string {
  switch (node.variable) {
    case "dayOfWeek":
      return `Day of week ${dayOperatorLabel(node.operator)} ${node.value
        .map((value) => DAY_LABELS[value])
        .join(", ")}`;
    case "platform": {
      const values = (
        Array.isArray(node.value) ? node.value : [node.value]
      ).map((value) => PLATFORM_LABELS[value]);
      return `Platform ${platformOperatorLabel(node.operator)} ${values.join(", ")}`;
    }
    case "currentTime":
      if (node.operator === "between") {
        const value = node.value as VisibilityTimeRangeValue;
        return `Current time is between ${formatTime(value.start)} and ${formatTime(
          value.end,
        )}`;
      }

      return `Current time ${timeOperatorLabel(node.operator)} ${formatTime(
        node.value as string,
      )}`;
    default:
      return "Unsupported rule";
  }
}

function dayOperatorLabel(operator: VisibilityDayOperator): string {
  return operator === "is_any_of" ? "is any of" : "is not any of";
}

function platformOperatorLabel(operator: VisibilityPlatformOperator): string {
  switch (operator) {
    case "is":
      return "is";
    case "is_not":
      return "is not";
    case "is_any_of":
      return "is any of";
  }
}

function timeOperatorLabel(
  operator: Exclude<VisibilityTimeOperator, "between">,
): string {
  switch (operator) {
    case "before":
      return "is before";
    case "after":
      return "is after";
    case "on_or_before":
      return "is on or before";
    case "on_or_after":
      return "is on or after";
  }
}

function timeStringToMinutes(value: string): number {
  validateTimeString(value);
  const parts = value.split(":");
  const hours = Number(parts[0]);
  const minutes = Number(parts[1]);
  return hours * 60 + minutes;
}

function validateTimeString(value: string): void {
  if (!/^\d{2}:\d{2}$/.test(value)) {
    throw new VisibilityConditionError(
      `Invalid time "${value}". Use HH:mm format.`,
    );
  }
}

function formatTime(value: string): string {
  const [rawHours, rawMinutes] = value.split(":");
  const hours = Number(rawHours);
  const minutes = Number(rawMinutes);
  const period = hours >= 12 ? "PM" : "AM";
  const twelveHour = hours % 12 === 0 ? 12 : hours % 12;
  return `${twelveHour}:${minutes.toString().padStart(2, "0")} ${period}`;
}
