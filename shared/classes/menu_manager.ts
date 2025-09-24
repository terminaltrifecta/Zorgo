import { SupabaseClient, RealtimeChannel } from "@supabase/supabase-js";

// define ports for menu state
export interface MenuStatePort<TMenuItem, TCategory> {
    getLastUpdatedAt(): Date;
    setMenu(menu: TMenuItem[]): void;
    setCategoryData(categories: TCategory[]): void;
    setLastUpdatedAt(date: Date): void;
}

// type to generate listener by importing supabase client
export type ChannelFactory = (
    client: SupabaseClient<any>,
    franchiseId: number,
    onChange: () => void,
) => RealtimeChannel;

export class MenuManager<TMenuItem, TCategory> {

    private franchise_id: number;
    private menuChannel: RealtimeChannel | null = null;

    // imported client, store that can be used from any project
    private readonly supabase: SupabaseClient<any>;
    private readonly store: MenuStatePort<TMenuItem, TCategory>;
    private readonly channelFactory: ChannelFactory;

    constructor(opts: {
        supabase: SupabaseClient<any>;
        store: MenuStatePort<TMenuItem, TCategory>;
        franchise_id: number;
        channelFactory?: ChannelFactory;
    }) {
        this.supabase = opts.supabase;
        this.store = opts.store;
        this.franchise_id = opts.franchise_id;
        this.channelFactory = opts.channelFactory ?? this.defaultChannelFactory;
    }

    public async start(): Promise<void> {
        if (!await this.isLocalMenuFresh()) {
            console.log("menu is not fresh, refreshing");
            await this.refreshLocalMenu();
        }
        else {
            console.log("menu is fresh, no need to refresh");
        }
        await this.subscribe();
    }

    public async stop(): Promise<void> {
        await this.unsubscribe();
    }

    //===============================================
    // menu metadata stuff
    // the following two functions are only run on startup
    //===============================================

    // find the last time the menu table was updated using largest timestamp
    private async remoteMenuLastUpdated(): Promise<Date> {
        const { data, error } = await this.supabase
            .from('items')
            .select('updated_at')
            .order('updated_at', { ascending: false })
            .limit(1)
            .single();
        if (error) {
            console.log(error, "error getting menu last updated")
            throw new Error("error getting menu last updated");
        }
        if (!data || !data.updated_at) {
            return new Date(0);
        }
        return new Date(data.updated_at as unknown as string);

    }

    // check if local menu is up to date, compare last fetched time to last updated time
    private async isLocalMenuFresh(): Promise<boolean> {
        const remoteMenuLastTouched = await this.remoteMenuLastUpdated();
        const localMenuLastTouched = this.store.getLastUpdatedAt();
        return remoteMenuLastTouched < localMenuLastTouched;
    }

    //===============================================
    // menu fetching
    //===============================================

    private async refreshLocalMenu(): Promise<void> {
        const { data: menuItemData, error: menuItemError } = await this.supabase
            .from('items')
            .select('*, base_items(category_id, franchise_id)')
            .eq('base_items.franchise_id', this.franchise_id)
        const { data: categoryData, error: categoryError } = await this.supabase
            .from('categories')
            .select('*')
            .eq('franchise_id', this.franchise_id)
        if (menuItemError) {
            console.log(menuItemError, "error refreshing menu data");
            throw new Error("error refreshing menu data");
        }
        if (categoryError) {
            console.log(categoryError, "error refreshing category data");
            throw new Error("error refreshing category data");
        }
        this.store.setMenu(menuItemData as unknown as TMenuItem[]);
        this.store.setCategoryData(categoryData as unknown as TCategory[]);
        this.store.setLastUpdatedAt(new Date());
    }

    //===============================================
    // active menu listening
    //===============================================

    private defaultChannelFactory(client: SupabaseClient<any>, franchise_id: number, onChange: () => void): RealtimeChannel {
        const channelName = `items-changes-${franchise_id}`;
        return client
            .channel(channelName)
            .on(
                'postgres_changes',
                { event: '*', schema: 'public', table: 'items', filter: `franchise_id=eq.${franchise_id}` },
                onChange
            );
    }

    // subscribe
    public async subscribe(): Promise<void> {
        if (this.menuChannel) {
            return;
        }
        this.menuChannel = this.channelFactory(this.supabase, this.franchise_id, () => {
            this.refreshLocalMenu();
        });
        this.menuChannel.subscribe();
    }
    // unsubscribe
    public async unsubscribe(): Promise<void> {
        if (!this.menuChannel) {
            return;
        }
        await this.menuChannel.unsubscribe();
        this.menuChannel = null;
    }

}



