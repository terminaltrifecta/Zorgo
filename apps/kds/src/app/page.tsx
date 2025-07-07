'use client';
import { useEffect } from "react";
import { useKdsStore } from "../store/kdsStore";
import OrderCard from "../components/OrderCard";
import ComponentSummary from "../components/ComponentSummary";

export default function KdsPage() {
  const { activeOrders, loading, init, error } = useKdsStore();

  // TODO: Replace with dynamic location selection. Hard-code for now.
  const LOCATION_ID = 1;

  useEffect(() => {
    init(LOCATION_ID);
    // cleanup on unmount
    return () => {
      const anyStore: any = useKdsStore as any;
      anyStore.channel?.unsubscribe();
    };
  }, []);

  if (loading) {
    return <div className="p-8 text-center">Loading orders…</div>;
  }

  if (error) {
    return <div className="p-8 text-center text-red-600">{error}</div>;
  }

  return (
    <div className="min-h-screen flex flex-col p-4">
      <h1 className="text-2xl font-bold mb-4">Kitchen Display</h1>
      {activeOrders.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-gray-500">
          No active orders 🎉
        </div>
      ) : (
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 flex-1 overflow-y-auto pb-36">
          {activeOrders.map((order) => (
            <OrderCard key={order.order_id} order={order} />
          ))}
        </div>
      )}
      <ComponentSummary />
    </div>
  );
}
