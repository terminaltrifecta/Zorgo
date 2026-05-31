import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useRef,
    type ReactNode,
} from "react";

type PageNavigationContextValue = {
    navigationEpoch: number;
    markPageReady: () => void;
};

const PageNavigationContext = createContext<PageNavigationContextValue | null>(
    null,
);

export function PageNavigationProvider({
    navigationEpoch,
    onPageReady,
    children,
}: {
    navigationEpoch: number;
    onPageReady: () => void;
    children: ReactNode;
}) {
    const epochRef = useRef(navigationEpoch);
    epochRef.current = navigationEpoch;

    const markPageReady = useCallback(() => {
        onPageReady();
    }, [onPageReady]);

    return (
        <PageNavigationContext.Provider
            value={{ navigationEpoch, markPageReady }}
        >
            {children}
        </PageNavigationContext.Provider>
    );
}

/** Call from page components when their initial content is ready to display. */
export function usePageReady(isLoading: boolean) {
    const context = useContext(PageNavigationContext);
    const epochAtMount = useRef(context?.navigationEpoch ?? 0);

    useEffect(() => {
        if (!context || isLoading) return;
        if (epochAtMount.current !== context.navigationEpoch) return;
        context.markPageReady();
    }, [context, isLoading]);
}
