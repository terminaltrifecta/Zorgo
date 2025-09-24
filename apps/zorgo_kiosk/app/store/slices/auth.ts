import { create } from "zustand";
import { User } from "@supabase/supabase-js";
import { AuthStatePort } from "../../../../../shared/classes/login_manager";


interface AuthState {
    user: User | null;
    setUser: (user: User) => void;
    clearUser: () => void;
    isLoggedIn: boolean;
    setIsLoggedIn: (isLoggedIn: boolean) => void;
    getUser: () => User | null;
}

const useAuthStore = create<AuthState>()(
    (set, get) => ({
        user: null,
        setUser: (user: User) => set({ user }),
        clearUser: () => set({ user: null }),
        isLoggedIn: false,
        setIsLoggedIn: (isLoggedIn: boolean) => set({ isLoggedIn }),
        getUser: () => get().user,
    }),

);

// adapter for login manager class
export const createAuthPort = (): AuthStatePort => {
    const get = useAuthStore.getState;
    return {
        setUser(user: User) {
            if (user) get().setUser(user);
            else get().clearUser();
        },
        setIsLoggedIn(isLoggedIn: boolean) {
            get().setIsLoggedIn(isLoggedIn);
        },
    };
};


// hook to update displayed user info
export const useGetUser = () => useAuthStore((state) => state.user);

export default useAuthStore;