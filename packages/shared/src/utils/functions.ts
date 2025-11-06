import { PermissionsAndroid } from "react-native"
import { PrinterStore, SessionStore, MenuStore, OrderStore } from "../store";

// request essential permissions to connect to hardware
export const requestPermissions = async (onSuccess: () => void): Promise<void> => {
    try {
        const permissions = await PermissionsAndroid.requestMultiple([
            PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
            PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
            PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
            PermissionsAndroid.PERMISSIONS.BLUETOOTH_ADVERTISE,
        ]);

        const allGranted = Object.values(permissions).every(
            status => status === PermissionsAndroid.RESULTS.GRANTED
        );

        if (!allGranted) {
            throw new Error("Permissions not granted");
        }

        onSuccess();
    } catch (error) {
        console.error('Permission request error:', error);
    }
};

// selectively choose which stores to instantiate
export const initStores = async (StartOrderStore?: boolean, StartPrinterStore?: boolean, StartSessionStore?: boolean, StartMenuStore?: boolean) => {
    if (StartSessionStore === true) {
        SessionStore.getState().start();
    }
    if (StartMenuStore === true) {
        MenuStore.getState().start();
    }
    if (StartOrderStore === true) {
        OrderStore.getState().start();
    }
    if (StartPrinterStore === true) {
        PrinterStore.getState().initializeManager();
    }
}
