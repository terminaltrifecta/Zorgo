import { create } from "zustand";
import { devtools } from "zustand/middleware";

interface StripeStore {
  connectedReader: any;
  readers: any[];
  terminal: any; // cache terminal object

  isDiscovering: boolean;
  mustInitialize: boolean;

  initializeReaders: () => void;
  discoverReaders: () => Promise<any[]>;
  connectToReader: (reader: any) => void;
  createPayment: () => void;
}

const initialState = {
  connectedReader: null,
  readers: [],
  terminal: null,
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
    initializeReaders: () => {},

    // this function returns a promise of type stripe reader array so that it can be shown
    // in settings when the user is trying to pair their system to a reader (should be done seldom)
    discoverReaders: () => {},

    // this function should take in a stripe reader as a parameter and store it under select reader.
    // this will be run on one of the results of discoverReaders
    connectToReader: (reader: any) => {},

    //
    createPayment: () => {},
  }))
);

export default useStripeStore;
