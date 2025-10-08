import { MenuItem, Category } from "@/app/config/interfaces";
import MenuStore, { setLastUpdatedAt, setMenu, setCategoryData } from "@/app/store/slices/menu";
import { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";


export class MenuManager {

    // replace this with saved location id :P
    private franchise_id: number;
    private menuChannel: RealtimeChannel | null = null;
    private readonly supabase: SupabaseClient<any>;

    constructor(opts: {
        supabase: SupabaseClient<any>;
        franchise_id: number;
    }) {
        this.franchise_id = opts.franchise_id;
        this.supabase = opts.supabase;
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
            .maybeSingle()
        if (error) {
            console.log(error, "error getting menu last updated", console.log(error))
        }
        return data?.updated_at as Date;

    }

    // check if local menu is up to date, compare last fetched time to last updated time
    private async isLocalMenuFresh(): Promise<boolean> {
        const remoteMenuLastTouched = await this.remoteMenuLastUpdated();
        const localMenuLastTouched = MenuStore.getState().lastUpdatedAt;
        return remoteMenuLastTouched >= localMenuLastTouched;
    }

    //===============================================
    // menu fetching
    //===============================================

    // fetch menu table, push to zustand

    // 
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
        setMenu(menuItemData as MenuItem[]);
        setCategoryData(categoryData as Category[]);
        setLastUpdatedAt(new Date());
    }

    //===============================================
    // active menu listening
    //===============================================


    private createMenuChannel(): RealtimeChannel {
        const channelName = `items-changes-${this.franchise_id}`;
        return this.supabase
            .channel(channelName)
            .on(
                'postgres_changes',
                { event: '*', schema: 'public', table: 'items', filter: `franchise_id=eq.${this.franchise_id}` },
                () => {
                    this.refreshLocalMenu();
                }
            );
    }

    // subscribe
    public async subscribe(): Promise<void> {
        if (this.menuChannel) {
            return;
        }
        this.menuChannel = this.createMenuChannel();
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



