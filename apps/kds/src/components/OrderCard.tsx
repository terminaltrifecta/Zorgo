import React from "react";
import { useKdsStore } from "../store/kdsStore";
import type { Order } from "../types/interfaces";

interface OrderCardProps {
  order: Order;
}

function Card({ children, className = "", ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      {...rest}
      className={`rounded-md border bg-white ${className}`}
    >
      {children}
    </div>
  );
}

export default function OrderCard({ order }: OrderCardProps) {
  const markComplete = useKdsStore((s) => s.markOrderComplete);

  const elapsedMinutes = Math.floor(
    (Date.now() - new Date(order.time_placed).getTime()) / 60000
  );
  const urgencyColor = elapsedMinutes > 10 ? "bg-red-500" : elapsedMinutes > 6 ? "bg-amber-500" : "bg-green-500";

  const handleDoubleClick = () => {
    markComplete(order.order_id);
  };

  return (
    <Card
      className="p-4 space-y-2 cursor-pointer select-none border-2 border-transparent hover:border-purple-400 transition"
      onDoubleClick={handleDoubleClick}
    >
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Order #{order.order_id}</h2>
        <span
          className={`text-xs text-white px-2 py-1 rounded ${urgencyColor}`}
        >
          {elapsedMinutes}m
        </span>
      </div>

      <p className="text-sm font-medium">
        {order.customer.first_name ? `${order.customer.first_name} ${order.customer.last_name}` : "Walk-in"}
      </p>

      <ul className="text-sm list-disc list-inside space-y-1">
        {order.items.map((item) => (
          <li key={item.ordered_item_id}>
            <span className="font-semibold">
              {item.quantity} × {item.name}
            </span>
            {item.components.length > 0 && (
              <ul className="ml-5 list-[circle] space-y-0.5">
                {item.components.map((c) => (
                  <li key={c.component_id} className="text-xs">
                    + {c.quantity} × {c.component_name}
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
} 