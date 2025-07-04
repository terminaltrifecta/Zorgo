import { Platform } from "react-native";
import type { AppDispatch, RootState } from "../redux/store";
import {
  requestBluetoothPermissions,
  initializeSDK,
  setConnectionError,
  setSdkInitialized,
  setConnectedReader,
} from "../redux/slices/salesSlice";

export interface PaymentIntentParamsStaging {
  cart: any; // CartData
  time: number;
  locationId: string;
  promoCode?: string;
  paymentType?: string;
  franchiseId: number;
  customerInfo?: { [key: string]: string | undefined };
}

export interface PaymentResult {
  success: boolean;
  paymentIntent?: any;
  error?: string;
}

const API_BASE_URL = "https://api.zorgotech.com";

export async function fetchConnectionToken(
  locationId: number
): Promise<string> {
  try {
    const response = await fetch(`${API_BASE_URL}/connection-token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ locationId, schema: "staging" }),
    });
    if (!response.ok) {
      throw new Error(`Failed to fetch connection token: ${response.status}`);
    }
    const data = await response.json();
    return data.secret;
  } catch (error) {
    console.error("[STRIPE] Connection token fetch error:", error);
    throw error;
  }
}

export async function createPaymentIntentStaging(
  params: PaymentIntentParamsStaging
) {
  const response = await fetch(
    `${API_BASE_URL}/api/services/create-payment-intent-staging`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(
      `Failed to create payment intent: ${response.status} ${errorText}`
    );
  }

  const data = await response.json();
  return {
    ...data.paymentIntent,
    client_secret: data.clientSecret,
  };
}

export async function processPaymentStaging(
  terminalMethods: { [key: string]: Function },
  params: PaymentIntentParamsStaging
): Promise<PaymentResult> {
  try {
    const paymentIntentData = await createPaymentIntentStaging(params);
    const { paymentIntent, error: retrieveError } =
      await terminalMethods.retrievePaymentIntent(
        paymentIntentData.client_secret
      );
    if (retrieveError)
      throw new Error(`Retrieve failed: ${retrieveError.message}`);

    const { paymentIntent: collectedPI, error: collectError } =
      await terminalMethods.collectPaymentMethod({ paymentIntent });
    if (collectError)
      throw new Error(`Collect failed: ${collectError.message}`);

    const { paymentIntent: confirmedPI, error: confirmError } =
      await terminalMethods.confirmPaymentIntent({
        paymentIntent: collectedPI,
      });
    if (confirmError)
      throw new Error(`Confirm failed: ${confirmError.message}`);

    return { success: true, paymentIntent: confirmedPI };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

export interface StripeTerminalSdk {
  initialize: () => Promise<any>;
  discoverReaders: (config: any) => Promise<any>;
  connectReader: (config: any) => Promise<any>;
}

const sleep = (ms: number) => new Promise((res) => setTimeout(res, ms));

export async function connectToReader(
  sdk: StripeTerminalSdk,
  locationId: string,
  dispatch: AppDispatch,
  getState: () => RootState
): Promise<any> {
  if (Platform.OS === "web") return null;

  const { connectedReader, sdkInitialized } = getState().sales.stripeTerminal;
  if (connectedReader) return connectedReader;

  const permsOk: boolean = await dispatch(
    requestBluetoothPermissions()
  ).unwrap();
  if (!permsOk) {
    dispatch(setConnectionError("BLUETOOTH_PERMISSION_DENIED"));
    throw new Error("BLUETOOTH_PERMISSION_DENIED");
  }

  if (!sdkInitialized) {
    const initResult = await dispatch(initializeSDK(sdk.initialize)).unwrap();
    dispatch(setSdkInitialized(true));
    if (initResult?.connectedReader) {
      dispatch(setConnectedReader(initResult.connectedReader));
      return initResult.connectedReader;
    }
  }

  for (let i = 0; i < 5; i++) {
    try {
      const discoveryResult = await sdk.discoverReaders({
        discoveryMethod: "bluetoothScan",
        simulated: true,
      });
      const readers: any[] = discoveryResult?.readers || discoveryResult;

      if (readers && readers.length > 0) {
        const connectResult = await sdk.connectReader({
          reader: readers[0],
          locationId,
        });
        if (connectResult?.reader) {
          dispatch(setConnectedReader(connectResult.reader));
          return connectResult.reader;
        }
        if (connectResult?.error) throw new Error(connectResult.error.message);
      }
    } catch (err: any) {
      dispatch(setConnectionError(String(err?.message || err)));
      if (i >= 4) throw err;
    }
    await sleep(2000 * (i + 1));
  }

  const finalError = "NO_READERS_FOUND";
  dispatch(setConnectionError(finalError));
  throw new Error(finalError);
}
