import { SupabaseClient, Session, User } from "@supabase/supabase-js";
import { OrderItem, Component } from "../../apps/zorgo_kiosk/app/config/interfaces";
//update interfaces to be global

export interface CartStatePort {
    addItemToCart: (item: OrderItem) => void;
    removeItemFromCart: (item: OrderItem) => void;
    updateItemInCart: (item: OrderItem, index: number) => void;
}

export class CartManager<TStore extends CartStatePort> {


    private readonly store: TStore;

    constructor(opts: {
        store: TStore;
    }) {
        this.store = opts.store;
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

}



