"use client";

import React, { useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
import { Undo } from "iconoir-react";
import { Order } from "../../interfaces";
import { formatPrice } from "../../utils/receiptUtils";
import { ORDER_STORE_CONSTANTS } from "../../constants";
import { apiFetch } from "../../utils/api";
import { openModalAndWait } from "../../store/ModalStore";
import { useLocationStore } from "../../store/LocationStore";
import { usePagedData } from "../../utils/usePagedData";
import type { PagedResult } from "../../metricSchemas";
import type { ConfirmationModalProps } from "../../types/props";
import {
  Table,
  type Action,
  type ColumnDef,
  type FilterDef,
  type TableSort,
} from "../Table";
import { Chip } from "../Chip";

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

// One confirmation for the whole selection. Refunding row by row would stack a modal
// per order and ask the same question N times.
const refundOrders = (orders: Order[]) =>
  openModalAndWait({
    type: "CONFIRMATION_MODAL",
    displayStyle: "dialog",
    props: {
      header:
        orders.length === 1
          ? "Refund this order?"
          : `Refund ${orders.length} orders?`,
      description:
        "Every charge is refunded in full. This cannot be undone.",
      confirm: {
        text: "Yes, refund",
        variant: "destructive",
        dismissMode: "close",
        handle: async () => {
          const results = await Promise.all(
            orders.map((order) =>
              apiFetch("/refund", {
                method: "POST",
                body: JSON.stringify({ orderId: order.order_id }),
              }),
            ),
          );
          const failed = results.filter((res) => !res.ok).length;
          if (failed)
            throw new Error(
              `Refund failed for ${failed} of ${results.length} orders.`,
            );
        },
      },
      reject: { text: "Cancel", dismissMode: "close" },
    } satisfies ConfirmationModalProps,
  });

const actions: Action<Order>[] = [
  {
    key: "refund",
    icon: Undo,
    label: "Refund",
    allowBulk: true,
    destructive: true,
    handler: refundOrders,
  },
];

const BASE_COLUMNS: ColumnDef<Order>[] = [
  {
    id: "order_code",
    header: "Order Code",
    accessorFn: (o) => o.order_code ?? "",
    cell: ({ getValue }) => {
      const code = getValue<string>();
      return (
        <span className="text-white/40 tabular-nums font-mono text-xs">
          {code ? `#${code}` : "—"}
        </span>
      );
    },
  },
  {
    // Not sortable: this shows the sum of settled charges while the endpoint can only
    // order by `orders.total`. Sorting one by the other would scramble the column.
    id: "total",
    header: "Total",
    enableSorting: false,
    accessorFn: orderTotal,
    cell: ({ getValue }) => (
      <span className="font-semibold text-white tabular-nums">
        {formatPrice(getValue<number>())}
      </span>
    ),
  },
  {
    // Customer name lives on the joined row, which the endpoint cannot order a page by.
    id: "customer",
    header: "Customer",
    enableSorting: false,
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

/** Column id → the `orders` column the endpoint sorts by. A column absent here is not
 *  sortable, which is why its ColumnDef carries enableSorting: false. */
const SORT_COLUMNS: Record<string, string> = {
  order_code: "order_code",
  placed: "time_placed",
  requested: "time_requested",
  status: "order_status",
};

const STATUS_FILTER: FilterDef = {
  id: "status",
  label: "Status",
  // STAGING is dropped: the endpoint excludes unsubmitted carts from every query, so
  // offering it would be an option that can only ever return nothing.
  options: Object.entries(STATUS_DISPLAY)
    .filter(([value]) => Number(value) !== S.STAGING)
    .map(([value, { label }]) => ({ value, label })),
};

interface OrderTableProps {
  /** Omit to span every franchise the caller can access. */
  franchiseId?: number;
  /** Omit to span all locations in scope. */
  locationId?: number;
  /** Where a row goes. Supplied by the app, which owns its own router and routes —
   *  this component is shared and cannot reach for one. Omit to make rows inert. */
  onRowClick?: (order: Order) => void;
}

export function OrderTable({ franchiseId, locationId, onRowClick }: OrderTableProps) {
  const franchises = useLocationStore((s) => s.franchises);
  const locations = useLocationStore((s) => s.locations);
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [sort, setSort] = useState<TableSort | null>({ id: "placed", desc: true });
  const [status, setStatus] = useState("");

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
      if (status) params.set("status", status);
      if (sort) {
        params.set("sortBy", SORT_COLUMNS[sort.id]!);
        params.set("sortDir", sort.desc ? "desc" : "asc");
      }
      return apiFetch(`/orders?${params.toString()}`)
        .then((res) => { if (!res.ok) throw new Error(`${res.status}`); return res.json() as Promise<PagedResult<Order>>; });
    },
    [franchiseId, locationId, debounced, status, sort],
  );

  const { data, loading, page, setPage } = usePagedData(fetcher, [
    franchiseId,
    locationId,
    debounced,
    status,
    sort?.id,
    sort?.desc,
  ]);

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
    <Table
      data={data.rows}
      columns={columns}
      actions={actions}
      loading={loading}
      noun="order"
      getRowId={(order) => String(order.order_id)}
      // Controlled: the search is a server round-trip, so the table must not filter the
      // page it was handed a second time.
      search={{
        placeholder: "Search by code, customer, location or status…",
        value: search,
        onChange: setSearch,
      }}
      filters={[STATUS_FILTER]}
      filterValues={{ status }}
      onFilterChange={(_id, value) => setStatus(value)}
      sort={sort}
      onSortChange={setSort}
      pagination={{
        page: data.page,
        pageSize: data.pageSize,
        total: data.total,
        onPageChange: setPage,
      }}
      onRowClick={onRowClick}
      emptyState={debounced ? `No orders matching "${debounced}".` : "No orders yet for this period."}
    />
  );
}
