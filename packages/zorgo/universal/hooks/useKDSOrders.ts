import { useMemo } from "react";
import type { Order } from "../interfaces";
import useDeviceSettingsStore from "../store/DeviceSettingsStore";
import useOrderStore from "../store/OrderStore";

const EMPTY_ARRAY: number[] = [];

export function useKdsOrders(): Order[] {
    const allOrders = useOrderStore(state => state.orders);
    const settings = useDeviceSettingsStore(state => state.settings);
    const filter = settings?.categoryFilter;
    const includeCategoryIds = filter?.includeCategoryIds ?? EMPTY_ARRAY;
    const excludeCategoryIds = filter?.excludeCategoryIds ?? EMPTY_ARRAY;

    return useMemo(() => {
        // Hide completed (2), cancelled (4), and kitchen-done (9) from KDS
        const orders = allOrders.filter(o => o.order_status !== 2 && o.order_status !== 4 && o.order_status !== 9);

        if (!includeCategoryIds.length && !excludeCategoryIds.length) return orders;

        return orders.filter(order => {
          const itemCategoryIds = order.items
            .map(i => i.category_id)
            .filter((id): id is number => id != null);

          if (includeCategoryIds.length > 0) {
            return itemCategoryIds.some(id => includeCategoryIds.includes(id));
          }

          if (!itemCategoryIds.length) return true;
          return itemCategoryIds.some(id => !excludeCategoryIds.includes(id));
        });
    }, [allOrders, includeCategoryIds, excludeCategoryIds]);
  }