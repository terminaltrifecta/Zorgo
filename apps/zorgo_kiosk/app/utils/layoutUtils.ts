// Shared layout utilities to avoid circular dependencies
export let isRootLayoutMounted = false;

export const setRootLayoutMounted = (value: boolean) => {
  isRootLayoutMounted = value;
};

// Reusable function to wait for root layout and navigate
export const waitForRootLayout = (
  navigate: (route: string, dismissAll?: boolean) => void,
  route: string,
  shouldDismissAll = false
) => {
  if (isRootLayoutMounted) {
    navigate(route, shouldDismissAll);
  } else {
    console.log("Kiosk: Waiting for root layout to mount...");
    setTimeout(() => waitForRootLayout(navigate, route, shouldDismissAll), 10);
  }
};
