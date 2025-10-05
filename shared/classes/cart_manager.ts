import { SupabaseClient, Session, User } from "@supabase/supabase-js";
import { OrderItem, Component, Customer, Order } from "../../apps/zorgo_kiosk/app/config/interfaces";
//update interfaces to be global

export interface CartStatePort {
    addItemToCart: (item: OrderItem) => void;
    removeItemFromCart: (item: OrderItem) => void;
    updateItemInCart: (item: OrderItem, index: number) => void;
    workingOrder: Order;
    getCustomerFirstName: () => string;
    getCustomerPhoneNumber: () => number;
}

export class CartManager<TStore extends CartStatePort> {


    private readonly store: TStore;
    private readonly supabase: SupabaseClient;
    constructor(opts: {
        store: TStore;
        supabase: SupabaseClient;
    }) {
        this.store = opts.store;
        this.supabase = opts.supabase;
    }

    public async start(): Promise<void> {
    }

    public async stop(): Promise<void> {
    }


    public addItemToCart(item: OrderItem): void {
        this.store.addItemToCart(item);
    }

    public updateItemInCart(item: OrderItem, index: number): void {
        this.store.updateItemInCart(item, index);
    }

    public removeItemFromCart(item: OrderItem): void {
        this.store.removeItemFromCart(item);
    }

    public async doesCustomerExist(phoneNumber: number): Promise<Customer | null> {
        const { data, error } = await this.supabase.from("customers").select("*").eq("phone_number", phoneNumber).limit(1).single()

        if (data) {
            return data;
        }
        else {
            return null;
        }


    }

    private async fetchCustomerFirstName(): Promise<string> {
        return this.store.workingOrder.customer.first_name;
    }

    public async createCustomer(): Promise<void> {
        const phoneNumber = this.store.getCustomerPhoneNumber();
        const firstName = this.store.getCustomerFirstName();

        const { data, error } = await this.supabase.from("customers").insert({ phone_number: phoneNumber, first_name: firstName });

        if (error) {
            console.error("Error creating customer", error);
            throw error;
        }
    }
}



