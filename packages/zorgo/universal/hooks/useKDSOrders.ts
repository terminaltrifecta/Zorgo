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

        return orders
            .map(order => {
                const filteredItems = order.items.filter(item => {
                    const cid = item.category_id;
                    if (cid == null) return true; // Keep items without a category

                    if (includeCategoryIds.length > 0) {
                        return includeCategoryIds.includes(cid);
                    }
                    if (excludeCategoryIds.length > 0) {
                        return !excludeCategoryIds.includes(cid);
                    }
                    return true;
                });

                return { ...order, items: filteredItems };
            })
            .filter(order => order.items.length > 0);
    }, [allOrders, includeCategoryIds, excludeCategoryIds]);
  }