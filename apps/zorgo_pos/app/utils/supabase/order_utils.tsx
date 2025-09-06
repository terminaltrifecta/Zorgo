import { supabase } from "@/app/lib/supabase";
import { Order, Customer, OrderItem, OrderComponent, RuleSelection, Selection } from "@/app/config/interfaces";
import { addOrders, getOrderIds } from "@/app/store/slices/orders";

// get new orders and returns order id
export const orderListener = supabase
    .channel('schema-db-changes')
    .on(
        'postgres_changes',
        {
            event: '*',
            schema: 'public',
            table: 'orders',
        },
        async (payload) => {
            const order: Order = payload.new as Order;
            const orders = await getOrders([order.order_id]);
        }
    )
    .subscribe()


const getOrders = async (order_ids: number[]): Promise<void> => {
    try {
        const { data, error } = await supabase
            .from('orders')
            .select(
                `order_id,
        customer_id, 
        location_id,
        order_method,
        order_type_id,
        time_placed,
        time_requested,
        order_status,

        customers (
            customer_id,
            first_name,
            last_name,
            phone_number,
            email
        ),

        order_items (
            order_item_id,
            item_id,
            quantity,
            price_at_order,
            order_id,
            comments,
            items (
                item_id,
                name,
                price
            )
        )

     

        `)
            .in('order_id', order_ids);


        console.log("order query data", data);

        if (error) {
            console.log("order query error", error)
        }
        else if (data) {
            const orders = data.map((raw) => {
                // Handle customer relationship - should be single object, not array
                const customer = Array.isArray(raw.customers) ? raw.customers[0] : raw.customers;

                return {
                    order_id: raw.order_id,
                    customer: {
                        customer_id: customer?.customer_id,
                        first_name: customer?.first_name || '',
                        last_name: customer?.last_name || '',
                        phone: customer?.phone_number?.toString() || '',
                        email: customer?.email
                    },
                    location_id: raw.location_id,
                    method_id: raw.order_method,
                    type_id: raw.order_type_id,
                    time_placed: raw.time_placed,
                    time_requested: raw.time_requested,
                    order_status: raw.order_status,
                    items: raw.order_items.map((item) => {
                        // Handle items relationship - should be single object, not array
                        const itemData = Array.isArray(item.items) ? item.items[0] : item.items;

                        return {
                            item_id: item.item_id,
                            name: itemData?.name || '',
                            price: item.price_at_order || itemData?.price,
                            quantity: item.quantity,
                            notes: item.comments

                        }
                    })
                }
            })
            addOrders(orders);
            console.log("orders added", orders);
        }
        else {
            console.log("order query data is empty", error)
        }

    }
    catch {
        console.log('Error getting orders');
        throw new Error('Error getting orders');
    }

}

// startup orders for specific location
// get all current order ids stored
// get all order ids for current location
//for all order ids that are not stored in the current location, retrieve their order ids


export const startupOrders = async (location_id: number): Promise<void> => {
    const order_ids = getOrderIds();
    const { data, error } = await supabase
        .from('orders')
        .select('order_id')
        .in('order_id', order_ids)
        .eq('location_id', location_id)

    if (error) {
        console.log("order query error", error)
    }
    else if (data) {
        const order_ids = data.map((raw) => {
            return raw.order_id
        })
        getOrders(order_ids);
    }
    else {
        console.log("order query data is empty", error)
    }
}



