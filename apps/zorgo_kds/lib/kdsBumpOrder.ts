// Double-tap bump: optimistic updateOrderStatus + write KITCHEN_DONE to Supabase.

import { supabase } from '@zorgo/universal/utils/supabase';
import useOrderStore from '@zorgo/universal/store/OrderStore';
import { ORDER_STORE_CONSTANTS } from '@zorgo/universal/constants';

/** Mark a ticket kitchen-done: optimistic local update + DB write. */
export async function bumpKitchenOrder(orderId: number): Promise<void> {
	const { PREPARING, KITCHEN_DONE } = ORDER_STORE_CONSTANTS.ORDER_STATUS;
	useOrderStore.getState().updateOrderStatus(orderId, KITCHEN_DONE);
	try {
		const { error } = await supabase
			.from('orders')
			.update({ order_status: KITCHEN_DONE })
			.eq('order_id', orderId);
		if (error) throw error;
	} catch (error) {
		useOrderStore.getState().updateOrderStatus(orderId, PREPARING);
		throw error;
	}
}
