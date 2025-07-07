'use client';
import { useKdsStore } from "../../store/kdsStore";
import OrderCard from "../../components/OrderCard";

export default function HistoryPage() {
  const pastOrders = useKdsStore((s) => s.pastOrders);

  return (
    <div className="min-h-screen p-4">
      <h1 className="text-2xl font-bold mb-4">Completed Orders</h1>
      {pastOrders.length === 0 ? (
        <div className="text-gray-500">No completed orders yet.</div>
      ) : (
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {pastOrders.map((order) => (
            <OrderCard key={order.order_id} order={order} />
          ))}
        </div>
      )}
    </div>
  );
} 