import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AuthStore, LocationStore, type AuthState } from "@zorgo";
import {
    defaultPageForScope,
    mobilePages,
    navScopeToMobileScope,
} from "./navigation/pages";
import { MobileNavProvider } from "./navigation/MobileNavContext";

import SignInPage from "./pages/sign-in/SignInPage";
import NotApprovedPage from "./pages/not-approved/NotApprovedPage";

import NavMenu from "./components/NavMenu";
import Navbar from "./components/Navbar";

export default function AppShell() {
    const [currentCategory, setCurrentCategory] = useState(0);
    const [currentPage, setCurrentPage] = useState(0);
    const [menuOpen, setMenuOpen] = useState(false);
    const insets = useSafeAreaInsets();

    const user = AuthStore((state: AuthState) => state.user);
    const loading = AuthStore((state: AuthState) => state.loading);
    const isInitialized = AuthStore((state: AuthState) => state.isInitialized);
    const franchiseStatus = AuthStore(
        (state: AuthState) => state.franchiseStatus,
    );
    const franchiseStatusResolved = AuthStore(
        (state: AuthState) => state.franchiseStatusResolved,
    );

    const navScope = LocationStore((state) => state.navScope);
    const franchises = LocationStore((state) => state.franchises);
    const franchiseId = LocationStore((state) => state.franchiseId);
    const selectedLocation = LocationStore((state) => state.selectedLocation);
    const exitToFranchise = LocationStore((state) => state.exitToFranchise);
    const exitToAccount = LocationStore((state) => state.exitToAccount);

    const currentScope = navScopeToMobileScope(navScope);
    const scopePages = mobilePages[currentScope];

    const navigateTo = useCallback((category: number, page: number) => {
        setCurrentCategory(category);
        setCurrentPage(page);
    }, []);

    const goToFranchises = useCallback(() => {
        const { category, page } = defaultPageForScope.Account;
        navigateTo(category, page);
    }, [navigateTo]);

    const goToLocations = useCallback(() => {
        const { category, page } = defaultPageForScope.Franchise;
        navigateTo(category, page);
    }, [navigateTo]);

    const goToConfigureLocation = useCallback(() => {
        const { category, page } = defaultPageForScope.Location;
        navigateTo(category, page);
    }, [navigateTo]);

    const mobileNavValue = useMemo(
        () => ({
            navigateTo,
            goToFranchises,
            goToLocations,
            goToConfigureLocation,
        }),
        [navigateTo, goToFranchises, goToLocations, goToConfigureLocation],
    );

    const hasInitializedNav = useRef(false);

    useEffect(() => {
        if (!user || franchiseStatus !== "healthy" || hasInitializedNav.current) {
            return;
        }
        hasInitializedNav.current = true;
        exitToAccount();
        goToFranchises();
    }, [user, franchiseStatus, exitToAccount, goToFranchises]);

    useEffect(() => {
        const { category, page } = defaultPageForScope[currentScope];
        setCurrentCategory(category);
        setCurrentPage(page);
    }, [navScope, currentScope]);

    const goBackText = useMemo(() => {
        let text = "";
        if (currentScope === "Location") {
            text = selectedLocation?.name ?? "Location";
        } else if (currentScope === "Franchise") {
            text =
                franchiseId != null
                    ? (franchises.find((f) => f.franchise_id === franchiseId)
                          ?.name ?? "Franchise")
                    : "Franchise";
        }
        if (text.length > 25) {
            return text.slice(0, 22) + "...";
        }
        return text;
    }, [currentScope, selectedLocation, franchiseId, franchises]);

    const handleGoBack = useCallback(() => {
        setMenuOpen(false);
        if (currentScope === "Location") {
            exitToFranchise();
            goToLocations();
        } else if (currentScope === "Franchise") {
            exitToAccount();
            goToFranchises();
        }
    }, [
        currentScope,
        exitToFranchise,
        exitToAccount,
        goToLocations,
        goToFranchises,
    ]);

    if (!isInitialized || loading || (user && !franchiseStatusResolved)) {
        return (
            <View
                className="flex-1 bg-primaryBg items-center justify-center"
                style={{ paddingTop: insets.top }}
            >
                <ActivityIndicator size="large" color="#ffffff" />
            </View>
        );
    }

    if (!user) {
        return (
            <View
                className="flex-1 bg-primaryBg"
                style={{ flex: 1, paddingTop: insets.top }}
            >
                <SignInPage />
            </View>
        );
    }

    if (franchiseStatus !== "healthy") {
        return (
            <View
                className="flex-1 bg-primaryBg"
                style={{ flex: 1, paddingTop: insets.top }}
            >
                <NotApprovedPage />
            </View>
        );
    }

    const CurrentPage =
        scopePages[currentCategory]?.[currentPage]?.page ?? scopePages[0][0].page;

    return (
        <MobileNavProvider value={mobileNavValue}>
            <View className="flex-1 bg-primaryBg" style={{ flex: 1 }}>
                <View className="flex-1" style={{ paddingTop: insets.top }}>
                    <CurrentPage />
                </View>
                <View
                    className="px-2"
                    style={{ paddingBottom: 8 + insets.bottom }}
                >
                    <Navbar
                        pagesInCategory={scopePages[currentCategory]}
                        currentPage={currentPage}
                        setCurrentPage={setCurrentPage}
                        onMenuPress={() => setMenuOpen(true)}
                    />
                </View>
                <NavMenu
                    visible={menuOpen}
                    onClose={() => setMenuOpen(false)}
                    pages={mobilePages}
                    currentScope={currentScope}
                    currentCategory={currentCategory}
                    currentPage={currentPage}
                    setCurrentCategory={setCurrentCategory}
                    setCurrentPage={setCurrentPage}
                    showBackButton={currentScope !== "Account"}
                    goBackText={goBackText}
                    onGoBack={handleGoBack}
                />
            </View>
        </MobileNavProvider>
    );
}
