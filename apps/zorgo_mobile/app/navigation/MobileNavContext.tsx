import { createContext, useContext } from "react";

interface MobileNavContextValue {
    navigateTo: (category: number, page: number) => void;
    goToFranchises: () => void;
    goToLocations: () => void;
    goToConfigureLocation: () => void;
}

const MobileNavContext = createContext<MobileNavContextValue | null>(null);

export function MobileNavProvider({
    children,
    value,
}: {
    children: React.ReactNode;
    value: MobileNavContextValue;
}) {
    return (
        <MobileNavContext.Provider value={value}>
            {children}
        </MobileNavContext.Provider>
    );
}

export function useMobileNav() {
    const context = useContext(MobileNavContext);
    if (!context) {
        throw new Error("useMobileNav must be used within MobileNavProvider");
    }
    return context;
}
