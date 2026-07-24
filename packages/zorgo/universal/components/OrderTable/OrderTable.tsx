"use client";

import React, { useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
import { Undo } from "iconoir-react";
import { Order } from "../../interfaces";
import { getOrderMethod } from "../../utils/orderUtils";
import { formatPrice } from "../../utils/receiptUtils";
import { ORDER_STORE_CONSTANTS } from "../../constants";
import { apiFetch } from "../../utils/api";
import { useModalStore } from "../../store/ModalStore";
import { useLocationStore } from "../../store/LocationStore";
import { usePagedData } from "../../utils/usePagedData";
import type { PagedResult } from "../../metricSchemas";
import type { ConfirmationModalProps } from "../../types/props";
import { Table } from "../Table";
import type { ColumnDef, Action } from "../Table/types";
import { Chip } from "../Chip";
import { openOrderPreviewModal } from "./OrderPreviewModal";

const S = ORDER_STORE_CONSTANTS.ORDER_STATUS;

const STATUS_DISPLAY: Record<number, { label: string; color: "blue" | "green" | "red" | "gray" }> = {
  [S.STAGING]: { label: "Staging", color: "gray" },
  [S.PENDING]: { label: "Pending", color: "blue" },
  [S.REQUESTED]: { label: "Requested", color: "blue" },
  [S.CONFIRMED]: { label: "Confirmed", color: "blue" },
  [S.PREPARING]: { label: "Preparing", color: "blue" },
  [S.KITCHEN_DONE]: { label: "Kitchen done", color: "blue" },
  [S.PARTIALLY_PAID]: { label: "Partially paid", color: "blue" },
  [S.PAID]: { label: "Paid", color: "green" },
  [S.COMPLETED]: { label: "Completed", color: "green" },
  [S.CANCELLED]: { label: "Cancelled", color: "red" },
};

const CHIP: Record<string, string> = {
  blue: "bg-blue-400/10 text-blue-300",
  green: "bg-green-400/10 text-green-300",
  red: "bg-red-400/10 text-red-300",
  gray: "bg-white/5 text-white/50",
};

const orderTotal = (o: Order) => o.charges.reduce((acc, c) => acc + c.total, 0);
const customerName = (o: Order) =>
  `${o.customer.first_name} ${o.customer.last_name ?? ""}`.trim();

// Default row order: actionable statuses float to the top, everything else after.
// TanStack renders `data` order when no column sort is active, so this becomes the
// default and any column-header sort overrides it (and removing the sort restores it).
const STATUS_RANK: Record<number, number> = {
  [S.REQUESTED]: 0,
  [S.PREPARING]: 1,
  [S.COMPLETED]: 2,
};
const statusRank = (o: Order) => STATUS_RANK[o.order_status] ?? 3;
const byDefaultOrder = (a: Order, b: Order) =>
  statusRank(a) - statusRank(b) ||
  new Date(b.time_placed).getTime() - new Date(a.time_placed).getTime();

function refundOrder(order: Order) {
  useModalStore.getState().openModal({
    type: "CONFIRMATION_MODAL",
    displayStyle: "dialog",
    props: {
      header: "Are you sure?",
      description:
        "This will refund all charges for this order. This action cannot be undone.",
      confirm: {
        text: "Yes, Refund",
        variant: "destructive",
        dismissMode: "close",
        handle: async () => {
          const res = await apiFetch(`/refund`, {
            method: "POST",
            body: JSON.stringify({ orderId: order.order_id }),
          });
          if (!res.ok) {
            const err = await res.json();
            throw new Error(err.error || `Refund failed: ${res.status}`);
          }
        },
      },
      reject: { text: "Cancel", dismissMode: "close" },
    } satisfies ConfirmationModalProps,
  });
}

const actions: Action<Order>[] = [
  { key: "refund", icon: Undo, label: "Refund", handler: (rows) => rows.forEach(refundOrder) },
];

const BASE_COLUMNS: ColumnDef<Order>[] = [

  {
    id: "order_code",
    header: "Order Code",
    accessorFn: (o) => o.order_code,
    cell: ({ getValue }) => (
      <span className="text-white/40 tabular-nums font-mono text-xs">
        #{getValue<number>()}
      </span>
    ),
  },
  {
    id: "total",
    header: "Total",
    accessorFn: orderTotal,
    cell: ({ getValue }) => (
      <span className="font-semibold text-white tabular-nums">
        {formatPrice(getValue<number>())}
      </span>
    ),
  },
  {
    id: "customer",
    header: "Customer",
    accessorFn: customerName,
    cell: ({ getValue }) => <span className="capitalize">{getValue<string>()}</span>,
  },
  {
    id: "placed",
    header: "Placed at",
    accessorFn: (o) => new Date(o.time_placed).getTime(),
    cell: ({ row }) => (
      <span className="text-white/50">
        {format(new Date(row.original.time_placed), "MMM d, h:mm a")}
      </span>
    ),
  },

  {
    id: "requested",
    header: "Requested at",
    accessorFn: (o) => (o.time_requested ? new Date(o.time_requested).getTime() : null),
    cell: ({ row }) =>
      row.original.time_requested ? (
        <span className="text-white/50">
          {format(new Date(row.original.time_requested), "MMM d, h:mm a")}
        </span>
      ) : (
        <span className="text-white/30">—</span>
      ),
  },
  {
    id: "status",
    header: "Status",
    accessorFn: (o) => o.order_status,
    enableSorting: false,
    cell: ({ getValue }) => {
      const d = STATUS_DISPLAY[getValue<number>()] ?? { label: "—", color: "gray" as const };
      return (
        <span className={`inline-flex rounded-full px-2 py-1 text-xs font-medium ${CHIP[d.color]}`}>
          {d.label}
        </span>
      );
    },
  },
];

const PAGE_SIZE = 20;

interface OrderTableProps {
  /** Omit to span every franchise the caller can access. */
  franchiseId?: number;
  /** Omit to span all locations in scope. */
  locationId?: number;
}

export function OrderTable({ franchiseId, locationId }: OrderTableProps) {
  const franchises = useLocationStore((s) => s.franchises);
  const locations = useLocationStore((s) => s.locations);
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  const fetcher = useMemo(
    () => (page: number) => {
      const params = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
      if (franchiseId != null) params.set("franchiseId", String(franchiseId));
      if (locationId != null) params.set("locationId", String(locationId));
      if (debounced) params.set("search", debounced);
      return apiFetch(`/orders?${params.toString()}`)
        .then((res) => { if (!res.ok) throw new Error(`${res.status}`); return res.json() as Promise<PagedResult<Order>>; });
    },
    [franchiseId, locationId, debounced],
  );

  const {
    data,
    loading,
    page,
    setPage
  } = usePagedData(fetcher, [franchiseId, locationId, debounced]);

  const sortedRows = useMemo(() => [...data.rows].sort(byDefaultOrder), [data.rows]);

  const columns = useMemo((): ColumnDef<Order>[] => {
    const extra: ColumnDef<Order>[] = [];
    if (franchiseId == null) {
      extra.push({
        id: "franchise",
        header: "Franchise",
        enableSorting: false,
        cell: ({ row }) => {
          const loc = locations.find((l) => l.location_id === row.original.location_id);
          const name = franchises.find((f) => f.franchise_id === loc?.franchise_id)?.name;
          return name ? <Chip label={name} seed={name} /> : <span className="text-white/30">—</span>;
        },
      });
    }
    if (locationId == null) {
      extra.push({
        id: "location",
        header: "Location",
        enableSorting: false,
        cell: ({ row }) => {
          const name = locations.find((l) => l.location_id === row.original.location_id)?.name;
          return name ? <Chip label={name} seed={name} /> : <span className="text-white/30">—</span>;
        },
      });
    }
    return [...extra, ...BASE_COLUMNS];
  }, [franchiseId, locationId, franchises, locations]);

  return (
    <div className="flex flex-col gap-3">
      <input
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search orders by customer…"
        className="w-full rounded-lg bg-white/5 border border-white/10 px-3 py-2 text-sm text-white placeholder:text-white/30 outline-none focus:border-white/20 transition-colors"
      />
      <Table
        mode="spacious"
        data={sortedRows}
        columns={columns}
        actions={actions}
        loading={loading}
        pagination={{
          page: data.page,
          pageSize: data.pageSize,
          total: data.total,
          onPageChange: setPage,
        }}
        onRowClick={(o) => openOrderPreviewModal(o)}
        emptyState={debounced ? `No orders matching "${debounced}".` : "No orders yet for this period."}
      />
    </div>
  );
}
