import { create } from "zustand";
import { devtools } from "zustand/middleware";
import {
  StripeTerminalSdkType,
  Reader,
} from "@stripe/stripe-terminal-react-native";
import { API_BASE_URL } from "../config/constants";

// all the functions in this file will take the terminal reference as a parameter so that they can hide all the logic while obeying the rules of hooks + sdk
interface StripeStore {
  connectedReader: any;
  readers: any[];

  isDiscovering: boolean;
  mustInitialize: boolean;

  initializeReaders: () => void;
  discoverReaders: () => Promise<any[]>;
  connectToReader: (reader: any) => void;
  createPayment: () => void;
  getConnectionToken: () => Promise<string>;
}

const initialState = {
  connectedReader: null,
  readers: [],
  isDiscovering: false,
  mustInitialize: false,
};

const useStripeStore = create<StripeStore>()(
  devtools((set, get) => ({
    ...initialState,

    // this function will
    // 1. check if connected reader is null (if no, skip to step 3)
    // 2. trigger the mustInitialize variable which triggers a useEffect
    // forcing the user to select a reader in settings
    // 3. get the connection token from the backend and connect to
    initializeReaders: (terminal: StripeTerminalSdkType) => {},

    // this function returns a promise of type stripe reader array so that it can be shown
    // in settings when the user is trying to pair their system to a reader (should be done seldom)
    discoverReaders: (terminal: StripeTerminalSdkType) => {},

    // this function should take in a stripe reader as a parameter and store it under select reader.
    // this will be run on one of the results of discoverReaders
    connectToReader: (
      reader: Reader.Type,
      terminal: StripeTerminalSdkType
    ) => {},

    // 
    createPayment: (terminal: StripeTerminalSdkType) => {},

    // this function will return the connection token so that it can be used as a provider
    getConnectionToken: async () => {
        const response = await fetch(`${API_BASE_URL}/connection-token`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                locationId: 1 // TODO: get locationId from user
            }),
        });
        const { secret } = await response.json();
        return secret;
    },
  }))
);

export default useStripeStore;
