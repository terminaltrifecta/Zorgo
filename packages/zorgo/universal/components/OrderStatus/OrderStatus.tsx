import type { SVGProps } from "react";
import { format, differenceInMilliseconds } from "date-fns";
import {
  ShoppingBag,
  Package,
  CreditCard,
  DoubleCheck,
  BadgeCheck,
  CheckCircle,
  Mail,
  XmarkCircle,
  Slash,
  Clock,
} from "iconoir-react";
import type { DetailedOrder } from "../../interfaces";
import type { EventRow } from "../../log";
import { getEventDisplay } from "../../log/eventDisplay";
import { ORDER_STORE_CONSTANTS } from "../../constants";
import type { Capability } from "../../capabilities";

type IconComponent = React.FC<SVGProps<SVGSVGElement>>;
type StatusColor = "blue" | "green" | "red" | "gray";

export const ORDER_EVENT_DISPLAY: Record<string, { label: string; color: StatusColor; icon?: IconComponent }> = {
  "order.placed":               { label: "Order placed",  color: "blue",  icon: ShoppingBag },
  "device.order_received":      { label: "Received",      color: "blue",  icon: Package },
  "order.requested":            { label: "Requested",     color: "blue",  icon: Clock },
  "order.paid":                 { label: "Paid",          color: "green", icon: CreditCard },
  "device.order_acknowledged":  { label: "Acknowledged",  color: "blue",  icon: DoubleCheck },
  "order.confirmed":            { label: "Confirmed",     color: "green", icon: CheckCircle },
  "order.confirmation_email_sent": { label: "Confirmation email sent", color: "green", icon: Mail },
  "order.completed":            { label: "Completed",     color: "green", icon: BadgeCheck },
  "order.failed":               { label: "Failed",        color: "red",   icon: XmarkCircle },
  "order.canceled":             { label: "Cancelled",     color: "red",   icon: Slash },
  // Rows written before the id lost its second "l" — still in the events table.
  "order.cancelled":            { label: "Cancelled",     color: "red",   icon: Slash },
  "order.catering.requested":   { label: "Requested",     color: "blue",  icon: Clock },
  "order.catering.confirmed":   { label: "Confirmed",     color: "green", icon: CheckCircle },
  "order.catering.charge_failed": { label: "Charge failed", color: "red", icon: XmarkCircle },
};

export function resolveEventDisplay(eventName: string): { label: string; color: StatusColor; icon?: IconComponent } {
  return ORDER_EVENT_DISPLAY[eventName] ?? getEventDisplay(eventName);
}

const APPROVAL_EVENTS = new Set([
  "order.catering.requested",
  "order.catering.confirmed",
  "order.catering.charge_failed",
  "order.canceled",
  "order.cancelled",
]);

export interface OrderApproval {
  status: "requested" | "confirmed" | "rejected";
  via: "pos" | "email_link" | "dashboard" | null;
  when: string;
  actorName: string | null;
}

/** null means no approval event exists yet — nearly every order today, since the
 *  email-link path never recorded a userId before this ticket. Render that honestly
 *  rather than a blank timeline. */
export function deriveApproval(order: DetailedOrder): OrderApproval | null {
  const relevant = order.events.filter((e) => APPROVAL_EVENTS.has(e.event_name));
  if (!relevant.length) return null;

  const latest = relevant[relevant.length - 1] as EventRow;
  const payload = latest.payload as { via?: string; userId?: string; deviceId?: number };

  const status: OrderApproval["status"] =
    latest.event_name === "order.catering.confirmed"
      ? "confirmed"
      : latest.event_name === "order.catering.requested"
        ? "requested"
        : "rejected";

  const actorName =
    typeof payload.userId === "string"
      ? (order.actorNames?.[payload.userId] ?? payload.userId)
      : typeof payload.deviceId === "number"
        ? `Device #${payload.deviceId}`
        : null;

  return { status, via: (payload.via as OrderApproval["via"]) ?? null, when: latest.created_at, actorName };
}

export interface OrderStatusInfo {
  label: string;
  color: StatusColor;
}

export function deriveOrderStatus(order: DetailedOrder): OrderStatusInfo {
  const S = ORDER_STORE_CONSTANTS.ORDER_STATUS;
  switch (order.order_status) {
    case S.REQUESTED:
      return { label: "Awaiting approval", color: "blue" };
    case S.CONFIRMED:
      return { label: "Confirmed", color: "green" };
    case S.CANCELLED:
      return order.is_catering ? { label: "Rejected", color: "red" } : { label: "Cancelled", color: "red" };
    case S.PAID:
    case S.PARTIALLY_PAID:
      return { label: "Paid", color: "green" };
    case S.PREPARING:
      return { label: "Preparing", color: "blue" };
    case S.KITCHEN_DONE:
    case S.COMPLETED:
      return { label: "Completed", color: "green" };
    default:
      return { label: "Pending", color: "gray" };
  }
}

/** Mirrors confirmOrder's own promotable-status check — the button only appears when
 *  clicking it wouldn't just no-op. */
export function isConfirmable(order: DetailedOrder): boolean {
  const S = ORDER_STORE_CONSTANTS.ORDER_STATUS;
  return order.order_status === (order.is_catering ? S.REQUESTED : S.STAGING);
}

function fmtDelta(ms: number) {
  if (ms < 1_000) return `${ms}ms`;
  if (ms < 60_000) return `${Math.round(ms / 1_000)}s`;
  if (ms < 3_600_000) return `${Math.round(ms / 60_000)}m`;
  return `${Math.round(ms / 3_600_000)}h`;
}

export interface StatusColorClasses {
  /** Field behind the status pill or a timeline icon. */
  bg: string;
  /** Ink on that field, and on the event's own label. */
  text: string;
  /** The bare dot drawn for an event that has no icon of its own. */
  dot: string;
}

export interface OrderStatusClasses {
  root: string;
  statusPill: string;
  approval: string;
  approvalEmpty: string;
  timeline: string;
  eventIcon: string;
  eventLabel: string;
  eventTime: string;
  connectorLine: string;
  connectorDelta: string;
  confirmButton: string;
  confirmError: string;
  colors: Record<StatusColor, StatusColorClasses>;
}

export type OrderStatusItemClasses = Partial<
  Omit<OrderStatusClasses, "colors"> & {
    colors: Partial<Record<StatusColor, Partial<StatusColorClasses>>>;
  }
>;

/** Portable theme tokens — every @zorgo/next site (ztech included, via its own
 *  --background/--foreground in globals.css) defines these, so a caller that passes
 *  no overrides still renders legibly on whatever background it's dropped onto.
 *  confirmButton/confirmError keep literal colors: a CTA and an error state read the
 *  same regardless of brand, so they're semantic, not theme-derived. */
export const ORDER_STATUS_DEFAULT_ITEM_CLASSES: OrderStatusClasses = {
  root: "flex flex-col gap-6 min-w-0 text-foreground",
  statusPill: "text-sm font-semibold px-3 py-1 rounded-full",
  approval: "text-foreground/60 text-sm",
  approvalEmpty: "text-foreground/40 text-sm",
  timeline: "flex items-start overflow-x-auto pb-2",
  eventIcon: "w-10 h-10 rounded-xl shrink-0 flex items-center justify-center",
  eventLabel: "text-xs font-medium text-center",
  eventTime: "text-foreground/30 text-xs text-center",
  connectorLine: "h-px w-8 bg-foreground/20",
  connectorDelta: "text-foreground/30 text-xs",
  confirmButton:
    "w-full py-4 rounded-lg text-base font-bold text-white bg-green-600 hover:bg-green-500 disabled:opacity-60 transition-colors",
  confirmError: "text-red-400 text-xs text-center",
  colors: {
    blue: { bg: "bg-blue-500/20", text: "text-blue-400", dot: "bg-blue-500/60" },
    green: { bg: "bg-green-500/20", text: "text-green-400", dot: "bg-green-500/60" },
    red: { bg: "bg-red-500/20", text: "text-red-400", dot: "bg-red-500/60" },
    gray: { bg: "bg-foreground/10", text: "text-foreground/50", dot: "bg-foreground/60" },
  },
};

/**
 * A slot **replaces** its default rather than appending to it: a site theming this is
 * swapping one class for another, and two conflicting Tailwind classes in one string
 * resolve by stylesheet order, not by who wrote them last.
 *
 * The defaults above are already portable (theme tokens, not literal colors), so most
 * callers pass nothing. Override a slot only for a one-off departure from the site's
 * own theme.
 */
export function mergeOrderStatusItemClasses(overrides?: OrderStatusItemClasses): OrderStatusClasses {
  const d = ORDER_STATUS_DEFAULT_ITEM_CLASSES;
  const { colors: colorOverrides, ...slotOverrides } = overrides ?? {};
  const colors = Object.fromEntries(
    (Object.keys(d.colors) as StatusColor[]).map((color) => [color, { ...d.colors[color], ...colorOverrides?.[color] }]),
  ) as Record<StatusColor, StatusColorClasses>;
  // An override object built from optional fields carries `undefined`s that would
  // otherwise clobber a default on spread.
  const slots = Object.fromEntries(Object.entries(slotOverrides).filter(([, value]) => value !== undefined));
  return { ...d, ...slots, colors };
}

const VIA_LABEL: Record<NonNullable<OrderApproval["via"]>, string> = {
  pos: "at the POS",
  dashboard: "from the dashboard",
  email_link: "via an emailed link",
};

export interface OrderStatusProps {
  order: DetailedOrder;
  /** A predicate over whichever capabilities the caller already resolved — ztech passes
   *  `useAccess().can`, a token-gated page passes one built from the server's resolved list.
   *  This component never fetches and holds no session of its own. */
  can: (capability: Capability) => boolean;
  onConfirm?: () => void | Promise<void>;
  confirming?: boolean;
  confirmError?: string | null;
  /** Per-slot Tailwind classes. Omitted slots keep the dark defaults above. */
  itemClasses?: OrderStatusItemClasses;
}

export function OrderStatus({ order, can, onConfirm, confirming, confirmError, itemClasses }: OrderStatusProps) {
  const slots = mergeOrderStatusItemClasses(itemClasses);
  const status = deriveOrderStatus(order);
  const approval = deriveApproval(order);
  const events = order.events;
  const showConfirm = Boolean(onConfirm) && can("catering.confirm") && isConfirmable(order);

  return (
    <div className={slots.root}>
      <div className="flex items-center gap-2">
        <span className={`${slots.statusPill} ${slots.colors[status.color].bg} ${slots.colors[status.color].text}`}>
          {status.label}
        </span>
      </div>

      <div className="flex flex-col gap-1">
        {approval === null ? (
          <span className={slots.approvalEmpty}>No approval recorded.</span>
        ) : approval.status === "requested" ? (
          <span className={slots.approval}>Awaiting approval.</span>
        ) : (
          <span className={slots.approval}>
            {approval.status === "confirmed" ? "Confirmed" : "Rejected"}
            {approval.actorName && ` by ${approval.actorName}`}
            {approval.via && ` ${VIA_LABEL[approval.via]}`}
            {" on "}
            {format(new Date(approval.when), "MMM d, h:mm a")}
          </span>
        )}
      </div>

      {events.length > 0 && (
        <div className={slots.timeline}>
          {events.map((event, idx) => {
            const display = resolveEventDisplay(event.event_name);
            const color = slots.colors[display.color];
            const isLast = idx === events.length - 1;
            const Icon = display.icon;
            return (
              <div key={event.id} className="flex items-start shrink-0">
                <div className="flex flex-col items-center gap-2 min-w-20">
                  <div className={`${slots.eventIcon} ${color.bg}`}>
                    {Icon ? (
                      <Icon width={18} height={18} className={color.text} />
                    ) : (
                      <div className={`w-2 h-2 rounded-full ${color.dot}`} />
                    )}
                  </div>
                  <span className={`${slots.eventLabel} ${color.text}`}>{display.label}</span>
                  <span className={slots.eventTime}>{format(new Date(event.created_at), "h:mm a")}</span>
                </div>
                {!isLast && (
                  <div className="flex flex-col items-center gap-1 mt-4 shrink-0">
                    <div className={slots.connectorLine} />
                    <span className={slots.connectorDelta}>
                      {fmtDelta(
                        differenceInMilliseconds(new Date(events[idx + 1]!.created_at), new Date(event.created_at)),
                      )}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {showConfirm && (
        <div className="flex flex-col gap-2">
          <button onClick={onConfirm} disabled={confirming} className={slots.confirmButton}>
            {confirming ? "Confirming…" : "Confirm This Order"}
          </button>
          {confirmError && <span className={slots.confirmError}>{confirmError}</span>}
        </div>
      )}
    </div>
  );
}
