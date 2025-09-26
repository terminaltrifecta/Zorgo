import { supabase } from "@/app/lib/supabase";
import { Order, Customer, OrderItem, OrderComponent, RuleSelection, Selection } from "@/app/config/interfaces";
import { useAddOrders } from "@/app/store/slices/orders";
import usePrintStore from "@/app/store/slices/printer";


/*
hai gaiz this is casey
this file retrieves and builds orders
i made use of a class to manage the realtime and startup stuff
the pipeline is as follows:
1. the order manager class is instantiated with the location id
2. the order manager class starts the realtime connection to supabase
3. the order manager class builds the orders with the function buildOrderObjects
4. the orders are added to the store with the hook useAddOrders
5. the orders are displayed in the app with the component OrderSummary
6. the orders are updated in the store with the hook useUpdateOrder


remember to keep functions and zustand stores seperate. it makes debugging a lot easier
*/


export class OrderManager {
    private locationId: number;
    private channel: any | null;

    constructor(locationId: number) {
        this.locationId = locationId;
        this.channel = supabase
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
                    await this.buildOrderObjects([order.order_id]);

                    // Automatically print receipt for new orders
                    try {
                        const printReceipt = usePrintStore.getState().printReceipt;
                        await printReceipt();
                        console.log("Automatically printed receipt for new order:", order.order_id);
                    } catch (error) {
                        console.error("Error auto-printing receipt for new order:", error);
                    }
                }
            );
    }

    public async start(): Promise<void> {
        await this.fetchedUnloadedOrders(this.locationId);
        if (this.channel) {
            await this.channel.subscribe();
        }
    }

    public async stop(): Promise<void> {
        if (this.channel) {
            await this.channel.unsubscribe();
            this.channel = null;
        }
    }

    private async buildOrderObjects(order_ids: number[]): Promise<void> {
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
                useAddOrders(orders);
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

    private async fetchedUnloadedOrders(location_id: number): Promise<void> {
        const { data, error } = await supabase
            .from('orders')
            .select('order_id')
            .eq('location_id', location_id)

        if (error) {
            console.log("order query error", error)
        }
        else if (data) {
            const order_ids = data.map((raw) => {
                return raw.order_id
            })
            this.buildOrderObjects(order_ids as number[]);
        }
        else {
            console.log("order query data is empty", error)
        }
    }

}